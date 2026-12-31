import { addDays, diffDays, todayKey, toKey, weekDaysMon } from './dates.js';
import { SLEEP_GOAL_MIN } from './sleep.js';

export const FILTERS = [
  { id: 'global', label: 'Global' },
  { id: 'treatment', label: 'Traitement' },
  { id: 'hygiene', label: 'Hygiène' },
  { id: 'sleep', label: 'Sommeil' },
];

export const habitFrequency = (h) => h.frequency || 'daily';

export function isInPeriod(period, date) {
  if (!period?.enabled) return false;
  if (period.start && date < period.start) return false;
  if (period.end && date > period.end) return false;
  return true;
}

export function isTreatmentActive(settings, date = todayKey()) {
  if (!settings.trackTreatment) return false;
  if (settings.treatmentPeriod?.enabled) return isInPeriod(settings.treatmentPeriod, date);
  return true;
}

export function isReducedActive(settings, date = todayKey()) {
  return isInPeriod(settings.reducedPeriod, date);
}

/** Une habitude est-elle masquée par les réglages (traitement / période allégée) pour `date` ? */
export function isHabitHidden(settings, h, date = todayKey()) {
  if (h.tag === 'treatment' && !isTreatmentActive(settings, date)) return true;
  if (h.secondDose && (!isTreatmentActive(settings, date) || settings.dosesPerDay === 1)) return true;
  if (h.pauseable && isReducedActive(settings, date)) return true;
  return false;
}

/**
 * Pour une habitude de fréquence `interval` (tous les N jours), calcule :
 *  - due        : true si attendue le jour `date`
 *  - nextDue    : prochaine date d'échéance YYYY-MM-DD (quand !due)
 *  - daysUntil  : nombre de jours jusqu'à nextDue (>= 1 quand !due, 0 quand due)
 */
export function intervalStatus(state, habit, date) {
  const n = Math.max(2, habit.intervalDays || 2);
  const anchor = habit.anchorDate || firstLogKey(state) || date;
  const doneBefore = Object.keys(state.logs)
    .filter((k) => k < date && (state.logs[k]?.done ?? []).includes(habit.id))
    .sort();

  if (habit.repeatMode === 'after_completion') {
    if (doneBefore.length > 0) {
      const last = doneBefore[doneBefore.length - 1];
      const nextDue = addDays(last, n);
      const d = diffDays(nextDue, date);
      return d <= 0 ? { due: true, nextDue: date, daysUntil: 0 } : { due: false, nextDue, daysUntil: d };
    }
    const d = diffDays(anchor, date);
    return d <= 0 ? { due: true, nextDue: date, daysUntil: 0 } : { due: false, nextDue: anchor, daysUntil: d };
  }

  // Mode calendrier fixe : tous les N jours à partir d'anchor
  const d = diffDays(date, anchor);
  if (d < 0) return { due: false, nextDue: anchor, daysUntil: -d };
  const rem = d % n;
  if (rem === 0) return { due: true, nextDue: date, daysUntil: 0 };
  const wait = n - rem;
  return { due: false, nextDue: addDays(date, wait), daysUntil: wait };
}

/** Habitude active/prévue pour le jour `date` (hors hebdomadaires, et hors intervalles non dus ni faits). */
export function isHabitDueOn(state, h, date = todayKey()) {
  if (isHabitHidden(state.settings, h, date)) return false;
  const freq = habitFrequency(h);
  if (freq === 'weekly') return false;
  if (freq === 'interval') {
    const log = state.logs[date];
    const doneOrSkipped = (log?.done ?? []).includes(h.id) || (log?.skipped ?? []).includes(h.id);
    if (doneOrSkipped) return true;
    return intervalStatus(state, h, date).due;
  }
  return true;
}

export const visibleHabits = (state, date = todayKey()) =>
  state.habits.filter((h) => isHabitDueOn(state, h, date));

/** Habitudes "plancher" = matin + soir (hors bonus et hors hebdomadaires). */
export const floorHabits = (state, date = todayKey()) =>
  visibleHabits(state, date).filter((h) => h.block !== 'bonus');

/** Progression d'une habitude hebdomadaire sur la semaine calendaire (lundi → dimanche) de `refDate`. */
export function weeklyProgress(state, habit, refDate = todayKey()) {
  const days = weekDaysMon(refDate);
  const target = Math.max(1, habit.weeklyTarget || 3);
  const allowOverTarget = habit.allowOverTarget !== false;
  const checks = days.map((k) => (state.logs[k]?.done ?? []).includes(habit.id));
  const count = checks.filter(Boolean).length;
  const activeDays = days.filter((k) => !isHabitHidden(state.settings, habit, k)).length;
  const validated = activeDays > 0 && (allowOverTarget ? count >= target : count === target);
  return {
    days,
    checks,
    count,
    target,
    allowOverTarget,
    activeDays,
    capped: !allowOverTarget && count >= target,
    validated,
  };
}

/** Nombre de semaines validées entre `startKey` et `endKey` (inclus) pour une habitude hebdomadaire. */
export function weeklySummary(state, habit, startKey, endKey, today = todayKey()) {
  if (!startKey || startKey > endKey) return { validatedWeeks: 0, totalWeeks: 0, current: weeklyProgress(state, habit, today) };
  const firstMonday = weekDaysMon(startKey)[0];
  const lastMonday = weekDaysMon(endKey)[0];
  const currentMonday = weekDaysMon(today)[0];

  let validatedWeeks = 0;
  let totalWeeks = 0;
  for (let m = firstMonday; m <= lastMonday; m = addDays(m, 7)) {
    const wp = weeklyProgress(state, habit, m);
    if (wp.activeDays === 0) continue;
    // Semaine en cours : comptée si déjà validée, sinon on n'impose pas d'échec avant dimanche
    if (m === currentMonday && !wp.validated) continue;
    totalWeeks++;
    if (wp.validated) validatedWeeks++;
  }
  return { validatedWeeks, totalWeeks, current: weeklyProgress(state, habit, today) };
}

/** Groupe d'habitudes mutuellement liées sur une journée (ex. douche matin / douche soir). */
export function habitLinkGroup(h) {
  if (h.linkGroup === 'none') return null;
  if (h.linkGroup) return h.linkGroup;
  if ((h.block === 'morning' || h.block === 'evening') && /\bdouche\b/i.test(h.label)) return 'shower';
  return null;
}

/** Raison d'état neutre sur la carte du jour, ou null si la carte est active normalement. */
export function habitNeutralReason(habit, floor, doneSet, skippedSet) {
  if (habit.tag === 'treatment' && skippedSet.has(habit.id)) {
    return 'Hors total du jour';
  }
  const group = habitLinkGroup(habit);
  if (group && !doneSet.has(habit.id)) {
    const otherDone = floor.find((x) => x.id !== habit.id && habitLinkGroup(x) === group && doneSet.has(x.id));
    if (otherDone) {
      const doneWord = group === 'shower' ? 'prise' : 'fait';
      if (otherDone.block === 'morning') return `Déjà ${doneWord} ce matin`;
      if (otherDone.block === 'evening') return `Déjà ${doneWord} ce soir`;
      return `Déjà ${doneWord}`;
    }
  }
  return null;
}

/** { done, total, skipped } pour un jour ; total = 0 si rien à évaluer. */
export function dayFloor(state, key, filter = 'global') {
  const floor = floorHabits(state, key);
  const log = state.logs[key];
  const doneSet = new Set(log?.done ?? []);
  const skippedSet = new Set(log?.skipped ?? []);

  const matches = (h) => {
    if (filter === 'treatment') return h.tag === 'treatment';
    if (filter === 'hygiene') return h.tag === 'hygiene';
    return true;
  };

  let done = 0;
  let total = 0;
  let skipped = 0;
  const seenGroups = new Set();

  for (const h of floor) {
    if (!matches(h)) continue;

    if (h.tag === 'treatment' && skippedSet.has(h.id)) {
      skipped++;
      continue;
    }

    const group = habitLinkGroup(h);
    if (group) {
      if (seenGroups.has(group)) continue;
      seenGroups.add(group);
      const groupHabits = floor.filter((x) => habitLinkGroup(x) === group);
      total++;
      if (groupHabits.some((x) => doneSet.has(x.id))) done++;
      continue;
    }

    total++;
    if (doneSet.has(h.id)) done++;
  }

  return { done, total, skipped };
}

/** Valeur 0..1 d'un jour pour un filtre, ou null si non évaluable. */
export function dayValue(state, key, filter) {
  if (filter === 'sleep') {
    const s = state.logs[key]?.sleep;
    if (!s) return null;
    return s.minutes >= SLEEP_GOAL_MIN ? 1 : 0;
  }
  const { done, total } = dayFloor(state, key, filter);
  return total === 0 ? null : done / total;
}

export const firstLogKey = (state) => Object.keys(state.logs).sort()[0] ?? null;

export function isNeutralDay(state, key, filter) {
  if (filter === 'sleep') return false;
  const { total, skipped } = dayFloor(state, key, filter);
  return total === 0 && skipped > 0;
}

/** Nombre de jours "validés" (valeur = 1) sur les n derniers jours (aujourd'hui inclus). */
export function countValidated(state, today, n, filter) {
  let c = 0;
  for (let i = 0; i < n; i++) if (dayValue(state, addDays(today, -i), filter) === 1) c++;
  return c;
}

/** Série en cours : jours consécutifs à 100 %. Aujourd'hui ou un jour neutre "Non prévu" n'interrompt pas la série. */
export function streak(state, today, filter) {
  const first = firstLogKey(state);
  if (!first) return 0;
  let key = today;
  if (dayValue(state, key, filter) !== 1 && !isNeutralDay(state, key, filter)) {
    key = addDays(key, -1);
  }
  let n = 0;
  while (key >= first) {
    if (isNeutralDay(state, key, filter)) {
      key = addDays(key, -1);
      continue;
    }
    if (dayValue(state, key, filter) !== 1) break;
    n++;
    key = addDays(key, -1);
  }
  return n;
}

/** Meilleure série enregistrée sur tout l'historique pour ce filtre. */
export function bestStreak(state, today, filter) {
  const first = firstLogKey(state);
  if (!first) return 0;
  let best = 0;
  let cur = 0;
  for (let key = first; key <= today; key = addDays(key, 1)) {
    if (isNeutralDay(state, key, filter)) continue;
    if (dayValue(state, key, filter) === 1) {
      cur++;
      if (cur > best) best = cur;
    } else {
      cur = 0;
    }
  }
  return best;
}

export function lastDays(today, n) {
  return Array.from({ length: n }, (_, i) => addDays(today, -(n - 1 - i)));
}

export function sleepAverage(state, keys) {
  const vals = keys.map((k) => state.logs[k]?.sleep?.minutes).filter((v) => typeof v === 'number');
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

/** Progression 0..1 d'un tracker (gère les valeurs négatives et décroissantes). */
export function trackerRatio(t) {
  if (!t) return 0;
  const span = t.target - t.start;
  if (span === 0) return t.current === t.target ? 1 : 0;
  return Math.min(1, Math.max(0, (t.current - t.start) / span));
}

/**
 * Pourcentage entier 0..100 si la valeur de départ est exploitable, sinon null
 * (ex. cible === départ ou poids/charge laissé à 0 kg sans valeur de départ réelle).
 */
export function trackerPercent(t) {
  if (!t || t.target === t.start) return null;
  if (t.start === 0 && t.unit?.trim().toLowerCase() === 'kg') return null;
  return Math.round(trackerRatio(t) * 100);
}

export { toKey };
