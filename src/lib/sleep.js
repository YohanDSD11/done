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

/** Durée en minutes entre une heure d'endormissement/coucher et une heure de réveil. */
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
 * Paramètres suggérés pour enregistrer une nuit se terminant le matin `nightDate`
 * (reprend le plan défini la veille au soir s'il existe).
 */
export function suggestedWakeForNight(state, nightDate) {
  const prevEvening = addDays(nightDate, -1);
  return effectiveBedPlan(state, prevEvening);
}

/** Construit un enregistrement complet de nuit à partir du réveil, de la durée et de la marge d'endormissement. */
export function buildSleepFromDuration({ minutes, label, wakeTime, latencyMin = 15 }) {
  const onset = wrap(parseHM(wakeTime) - minutes);
  const bed = wrap(onset - latencyMin);
  return {
    minutes,
    label: label || fmtDuration(minutes),
    wakeTime,
    latencyMin,
    onsetTime: toHM(onset),
    bedTime: toHM(bed),
  };
}

/** Construit un enregistrement complet de nuit à partir de l'heure de coucher, de l'heure de réveil et de la marge. */
export function buildSleepFromBedtime({ bedTime, wakeTime, latencyMin = 15 }) {
  const onset = wrap(parseHM(bedTime) + latencyMin);
  const minutes = wrap(parseHM(wakeTime) - onset);
  return {
    minutes,
    label: fmtDuration(minutes),
    wakeTime,
    latencyMin,
    onsetTime: toHM(onset),
    bedTime,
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
