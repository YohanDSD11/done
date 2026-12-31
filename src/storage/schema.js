// Schéma des données + normalisation (utilisée au chargement ET à l'import).
export const SCHEMA_VERSION = 1;

export const DEFAULT_SETTINGS = {
  trackTreatment: false, // fonctionnalité Traitement activée globalement ou non
  dosesPerDay: 2, // 1 ou 2 prises / jour
  treatmentPeriod: { enabled: false, start: '', end: '' },
  reducedPeriod: { enabled: false, start: '', end: '' }, // période allégée (masque les habitudes optionnelles)
  appleHealthSyncEnabled: false, // mode synchro Apple Santé (désactivé par défaut)
  wakeTime: '06:45',
  wakePresets: ['06:45', '07:00'],
  latencyMin: 15,
  targetCycles: 5, // 5 ou 6
  lastExport: null,
};

export const createEmptyState = () => ({
  app: 'done',
  version: SCHEMA_VERSION,
  updatedAt: null, // horodatage de la dernière modification (sert à la synchro compte)
  settings: {
    ...DEFAULT_SETTINGS,
    treatmentPeriod: { ...DEFAULT_SETTINGS.treatmentPeriod },
    reducedPeriod: { ...DEFAULT_SETTINGS.reducedPeriod },
    wakePresets: [...DEFAULT_SETTINGS.wakePresets],
  },
  habits: [], // { id, block, label, hint?, tag, linkGroup?, pauseable?, secondDose?, screens?, frequency?, weeklyTarget?, intervalDays?, repeatMode?, anchorDate? }
  logs: {}, // { 'YYYY-MM-DD': { done: [habitId], skipped?: [habitId], sleep: { ... } | null, bedPlan: { ... } | null } }
  killlist: [], // [{ id, name, items: [{ id, label, done, tracker }] }]
  reviews: [], // [{ id, date, title, subtitle, context, status, highlights, blockers, adjustment, snapshot }]
  todos: [], // [{ id, text, note, tag, deadline, priority, createdAt, completedAt }]
});

export const hasContent = (s) =>
  s.habits.length > 0 ||
  s.killlist.length > 0 ||
  s.reviews.length > 0 ||
  (s.todos?.length ?? 0) > 0 ||
  Object.keys(s.logs).length > 0;

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const str = (v, d = '') => (typeof v === 'string' ? v : d);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const arr = (v) => (Array.isArray(v) ? v : []);
const HM = /^\d{1,2}:\d{2}$/;
const KEY = /^\d{4}-\d{2}-\d{2}$/;

function normPeriod(p) {
  if (!isObj(p)) return { enabled: false, start: '', end: '' };
  return {
    enabled: !!p.enabled,
    start: KEY.test(p.start) ? p.start : '',
    end: KEY.test(p.end) ? p.end : '',
  };
}

function normHabit(h) {
  if (!isObj(h) || !h.id || typeof h.label !== 'string') return null;
  const frequency = ['daily', 'weekly', 'interval'].includes(h.frequency) ? h.frequency : 'daily';
  const weeklyTarget = num(h.weeklyTarget);
  const intervalDays = num(h.intervalDays);
  return {
    id: String(h.id),
    block: ['morning', 'evening', 'bonus'].includes(h.block) ? h.block : 'bonus',
    label: h.label,
    hint: str(h.hint),
    tag: h.tag === 'treatment' || h.tag === 'hygiene' ? h.tag : null,
    linkGroup: str(h.linkGroup),
    pauseable: Boolean(h.pauseable ?? h.sport),
    secondDose: !!h.secondDose,
    screens: !!h.screens,
    frequency,
    weeklyTarget: weeklyTarget === null ? 3 : Math.min(7, Math.max(1, Math.round(weeklyTarget))),
    allowOverTarget: h.allowOverTarget !== false,
    intervalDays: intervalDays === null ? 2 : Math.min(365, Math.max(2, Math.round(intervalDays))),
    repeatMode: h.repeatMode === 'after_completion' ? 'after_completion' : 'fixed',
    anchorDate: KEY.test(h.anchorDate) ? h.anchorDate : '',
  };
}

function normTracker(t) {
  if (!isObj(t)) return null;
  const start = num(t.start);
  const target = num(t.target);
  if (start === null || target === null) return null;
  return {
    start,
    target,
    current: num(t.current) ?? start,
    unit: str(t.unit),
    updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : null,
  };
}

function normItem(i) {
  if (!isObj(i) || !i.id || typeof i.label !== 'string') return null;
  return { id: String(i.id), label: i.label, done: !!i.done, tracker: normTracker(i.tracker) };
}

function normCategory(c) {
  if (!isObj(c) || !c.id || typeof c.name !== 'string') return null;
  return { id: String(c.id), name: c.name, items: arr(c.items).map(normItem).filter(Boolean) };
}

function normSnapshot(snap) {
  if (!isObj(snap)) return null;
  const trackers = {};
  if (isObj(snap.trackers)) {
    for (const [k, v] of Object.entries(snap.trackers)) {
      const n = num(v);
      if (n !== null) trackers[String(k)] = n;
    }
  }
  return {
    date: KEY.test(snap.date) ? snap.date : '',
    floor30d: num(snap.floor30d),
    sleepAvg14d: num(snap.sleepAvg14d),
    killDone: num(snap.killDone),
    killTotal: num(snap.killTotal),
    checkedIds: arr(snap.checkedIds).map(String),
    trackers,
  };
}

function normReview(r) {
  if (!isObj(r) || !r.id) return null;
  return {
    id: String(r.id),
    date: KEY.test(r.date) ? r.date : '',
    title: str(r.title, 'Bilan'),
    subtitle: str(r.subtitle),
    context: str(r.context),
    status: r.status === 'done' ? 'done' : 'upcoming',
    highlights: str(r.highlights),
    blockers: str(r.blockers),
    adjustment: str(r.adjustment),
    snapshot: normSnapshot(r.snapshot),
  };
}

function normTodo(t) {
  if (!isObj(t) || !t.id || typeof t.text !== 'string') return null;
  return {
    id: String(t.id),
    text: t.text,
    note: str(t.note),
    tag: str(t.tag),
    deadline: KEY.test(t.deadline) ? t.deadline : '',
    priority: !!t.priority,
    createdAt: typeof t.createdAt === 'string' ? t.createdAt : '',
    completedAt: typeof t.completedAt === 'string' ? t.completedAt : null,
  };
}

function normSleep(s) {
  if (!isObj(s)) return null;
  const minutes = num(s.minutes);
  if (minutes === null) return null;
  const latencyMin = num(s.latencyMin);
  const inBedMinutes = num(s.inBedMinutes);
  return {
    minutes,
    inBedMinutes: inBedMinutes === null ? null : Math.max(0, inBedMinutes),
    label: str(s.label),
    wakeTime: HM.test(s.wakeTime) ? s.wakeTime.padStart(5, '0') : null,
    latencyMin: latencyMin === null ? null : Math.min(120, Math.max(0, latencyMin)),
    onsetTime: HM.test(s.onsetTime) ? s.onsetTime.padStart(5, '0') : null,
    bedTime: HM.test(s.bedTime) ? s.bedTime.padStart(5, '0') : null,
    source: s.source === 'apple_health' ? 'apple_health' : 'manual',
    manualOverride: !!s.manualOverride,
  };
}

function normBedPlan(p) {
  if (!isObj(p) || !HM.test(p.wakeTime)) return null;
  const cycles = p.cycles === 5 || p.cycles === 6 ? p.cycles : 5;
  const latencyMin = num(p.latencyMin);
  return {
    wakeTime: p.wakeTime.padStart(5, '0'),
    cycles,
    latencyMin: latencyMin === null ? 15 : Math.min(120, Math.max(0, latencyMin)),
  };
}

function normLogs(logs) {
  const out = {};
  if (!isObj(logs)) return out;
  for (const [k, v] of Object.entries(logs)) {
    if (!KEY.test(k) || !isObj(v)) continue;
    out[k] = {
      done: arr(v.done).map(String),
      skipped: arr(v.skipped).map(String),
      sleep: normSleep(v.sleep),
      bedPlan: normBedPlan(v.bedPlan),
    };
  }
  return out;
}

/** Valide et complète un objet brut. Lève une Error lisible si le format est inconnu. */
export function normalizeState(raw) {
  if (!isObj(raw)) throw new Error('Le fichier ne contient pas de données valides.');
  if (raw.app !== 'done' && !('habits' in raw || 'killlist' in raw || 'logs' in raw || 'todos' in raw)) {
    throw new Error('Ce fichier ne ressemble pas à une sauvegarde Done.');
  }
  const habits = arr(raw.habits).map(normHabit).filter(Boolean);
  const s = isObj(raw.settings) ? raw.settings : {};
  const settings = {
    ...DEFAULT_SETTINGS,
    treatmentPeriod: normPeriod(s.treatmentPeriod),
    reducedPeriod: normPeriod(s.reducedPeriod),
    wakePresets: [...DEFAULT_SETTINGS.wakePresets],
  };
  if (typeof s.trackTreatment === 'boolean') settings.trackTreatment = s.trackTreatment;
  else settings.trackTreatment = habits.some((h) => h.tag === 'treatment');
  if (typeof s.appleHealthSyncEnabled === 'boolean') settings.appleHealthSyncEnabled = s.appleHealthSyncEnabled;
  if (s.dosesPerDay === 1 || s.dosesPerDay === 2) settings.dosesPerDay = s.dosesPerDay;
  if (HM.test(s.wakeTime)) settings.wakeTime = s.wakeTime.padStart(5, '0');
  const presets = arr(s.wakePresets).filter((p) => HM.test(p)).slice(0, 4);
  if (presets.length) settings.wakePresets = presets.map((p) => p.padStart(5, '0'));
  if (num(s.latencyMin) !== null) settings.latencyMin = Math.min(120, Math.max(0, s.latencyMin));
  if (s.targetCycles === 5 || s.targetCycles === 6) settings.targetCycles = s.targetCycles;
  if (typeof s.lastExport === 'string') settings.lastExport = s.lastExport;

  return {
    app: 'done',
    version: SCHEMA_VERSION,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    settings,
    habits,
    logs: normLogs(raw.logs),
    killlist: arr(raw.killlist).map(normCategory).filter(Boolean),
    reviews: arr(raw.reviews).map(normReview).filter(Boolean),
    todos: arr(raw.todos).map(normTodo).filter(Boolean),
  };
}
