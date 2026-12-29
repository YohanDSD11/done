import { pad } from './dates.js';

export const parseHM = (s) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};

export const wrap = (m) => ((m % 1440) + 1440) % 1440;

/** 405 -> "6h45" ; 15 -> "00h15" ; 1380 -> "23h00" */
export const fmtClock = (m) => {
  const v = wrap(m);
  const h = Math.floor(v / 60);
  return `${h === 0 ? '00' : h}h${pad(v % 60)}`;
};

/** 450 -> "7h30" */
export const fmtDuration = (m) => `${Math.floor(m / 60)}h${pad(Math.round(m % 60))}`;

export const hmToLabel = (hm) => fmtClock(parseHM(hm));

/** Format français : 1 234 / -5 000 / 72,5 */
export const fmtNum = (n) =>
  Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 }).replace(/\u202f|\u00a0/g, '\u00a0');

export const fmtValue = (n, unit) => `${fmtNum(n)}${unit ? `\u00a0${unit}` : ''}`;
