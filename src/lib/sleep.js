import { addDays, pad } from './dates.js';
import { fmtDuration, parseHM, wrap } from './time.js';

export const CYCLE_MIN = 90;
export const SLEEP_GOAL_MIN = 450; // 7h30

/** 405 -> "06:45" */
export const toHM = (m) => {
  const v = wrap(m);
  return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`;
};

/**
 * Pour une heure de réveil, un nombre de cycles et une marge d'endormissement :
 *  - dur   : durée de sommeil (cycles × 90 min)
 *  - onset : heure d'endormissement
 *  - bed   : heure conseillée au lit / écrans coupés (onset − marge)
 * Valeurs en minutes depuis minuit (0..1439).
 */
export function sleepPlan(wakeTime, cycles, latencyMin) {
  const wake = parseHM(wakeTime);
  const dur = cycles * CYCLE_MIN;
  const onset = wrap(wake - dur);
  const bed = wrap(onset - latencyMin);
  return { cycles, dur, onset, bed };
}

/** Durée en minutes entre deux heures "HH:MM" (gère le passage de minuit). */
export function sleepDurationBetween(startTime, wakeTime) {
  const diff = wrap(parseHM(wakeTime) - parseHM(startTime));
  return diff === 0 ? 1440 : diff;
}

/**
 * Cible de coucher applicable pour un soir donné (`eveningDate`) :
 * plan spécifique à ce soir s'il existe, sinon réglages par défaut.
 */
export function effectiveBedPlan(state, eveningDate) {
  const saved = state.logs[eveningDate]?.bedPlan;
  if (saved) return saved;
  return {
    wakeTime: state.settings.wakeTime,
    cycles: state.settings.targetCycles,
    latencyMin: state.settings.latencyMin,
  };
}

/**
 * Pré-remplissage intelligent pour logger une nuit se terminant le matin `nightDate` :
 * 1) nuit déjà enregistrée ce matin-là,
 * 2) sinon cible définie la veille au soir (si existante),
 * 3) sinon dernier horaire saisi manuellement,
 * 4) sinon cible calculée depuis les réglages par défaut.
 */
export function suggestedSleepInputs(state, nightDate) {
  const existing = state.logs[nightDate]?.sleep;
  if (existing?.bedTime && existing?.wakeTime) {
    return {
      bedTime: existing.bedTime,
      wakeTime: existing.wakeTime,
      latencyMin: existing.latencyMin ?? state.settings.latencyMin,
    };
  }
  const prevEvening = addDays(nightDate, -1);
  const prevBedPlan = state.logs[prevEvening]?.bedPlan;
  if (prevBedPlan) {
    const p = sleepPlan(prevBedPlan.wakeTime, prevBedPlan.cycles, prevBedPlan.latencyMin);
    return {
      bedTime: toHM(p.bed),
      wakeTime: prevBedPlan.wakeTime,
      latencyMin: prevBedPlan.latencyMin,
    };
  }
  const recentKeys = Object.keys(state.logs)
    .filter((k) => k < nightDate && state.logs[k]?.sleep?.bedTime && state.logs[k]?.sleep?.wakeTime)
    .sort();
  if (recentKeys.length > 0) {
    const last = state.logs[recentKeys[recentKeys.length - 1]].sleep;
    return {
      bedTime: last.bedTime,
      wakeTime: last.wakeTime,
      latencyMin: last.latencyMin ?? state.settings.latencyMin,
    };
  }
  const def = sleepPlan(state.settings.wakeTime, state.settings.targetCycles, state.settings.latencyMin);
  return {
    bedTime: toHM(def.bed),
    wakeTime: state.settings.wakeTime,
    latencyMin: state.settings.latencyMin,
  };
}

/** Construit un enregistrement de nuit depuis l'heure de coucher, l'heure de réveil et la marge d'endormissement. */
export function buildSleepFromBedtime({
  bedTime,
  wakeTime,
  latencyMin = 15,
  source = 'manual',
  manualOverride = false,
}) {
  const inBedMinutes = sleepDurationBetween(bedTime, wakeTime);
  const minutes = inBedMinutes - latencyMin;
  if (minutes <= 0) return null;
  const onset = wrap(parseHM(bedTime) + latencyMin);
  return {
    minutes,
    inBedMinutes,
    label: fmtDuration(minutes),
    wakeTime,
    latencyMin,
    onsetTime: toHM(onset),
    bedTime,
    source,
    manualOverride,
  };
}

/**
 * Fusionne une nuit issue d'Apple Santé (durée déjà mesurée, sans double déduction de marge).
 * Respecte une éventuelle modification manuelle (`manualOverride: true`).
 */
export function applyExternalSleepSync(existingSleep, synced) {
  if (existingSleep?.manualOverride) return existingSleep;
  if (!synced || typeof synced.minutes !== 'number' || synced.minutes <= 0) return existingSleep ?? null;
  return {
    minutes: synced.minutes,
    inBedMinutes: synced.inBedMinutes ?? null,
    label: synced.label || fmtDuration(synced.minutes),
    wakeTime: synced.wakeTime || null,
    latencyMin: 0,
    onsetTime: synced.onsetTime || synced.bedTime || null,
    bedTime: synced.bedTime || null,
    source: 'apple_health',
    manualOverride: false,
  };
}

/** Moyenne circulaire sur 24h d'une liste d'heures "HH:MM" (gère le passage de minuit). */
export function avgClockMinutes(hmList) {
  if (!hmList.length) return null;
  let sin = 0;
  let cos = 0;
  for (const hm of hmList) {
    const a = (parseHM(hm) / 1440) * 2 * Math.PI;
    sin += Math.sin(a);
    cos += Math.cos(a);
  }
  if (Math.hypot(sin, cos) < 1e-6) return null;
  const angle = Math.atan2(sin, cos);
  const mins = Math.round(((angle < 0 ? angle + 2 * Math.PI : angle) / (2 * Math.PI)) * 1440);
  return wrap(mins);
}

/** Description factuelle de la méthode/source utilisée pour un ensemble de nuits. */
export function sleepMethodNote(sleeps) {
  if (!sleeps.length) return '';
  const synced = sleeps.filter((s) => s.source === 'apple_health').length;
  const manual = sleeps.length - synced;
  if (synced === sleeps.length) return 'source Apple Santé (marge non re-déduite)';
  if (synced > 0 && manual > 0) return 'sources mixtes (Apple Santé + saisie manuelle avec marge déduite)';
  const latencies = sleeps.map((s) => s.latencyMin).filter((v) => typeof v === 'number');
  if (latencies.length === 0) return 'durée de sommeil déclarée';
  const unique = new Set(latencies);
  const lat =
    unique.size === 1
      ? latencies[0]
      : Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length);
  return unique.size === 1
    ? `marge d'endormissement de ${lat} min déduite`
    : `marge d'endormissement moyenne de ${lat} min déduite`;
}
