import { parseHM, wrap } from './time.js';

export const CYCLE_MIN = 90;
export const SLEEP_GOAL_MIN = 450; // 7h30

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
