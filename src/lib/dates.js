export const pad = (n) => String(n).padStart(2, '0');

export const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromKey = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const todayKey = () => toKey(new Date());

export const addDays = (key, n) => {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
};

/** a - b en jours (négatif si a est avant b). */
export const diffDays = (a, b) => Math.round((fromKey(a) - fromKey(b)) / 86400000);

/** 0 = lundi … 6 = dimanche */
export const weekdayMon = (key) => (fromKey(key).getDay() + 6) % 7;

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const formatLong = (key) =>
  cap(fromKey(key).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));

export const formatYear = (key) => String(fromKey(key).getFullYear());

export const formatShort = (key) =>
  fromKey(key).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDayMonth = (key) =>
  fromKey(key).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

export function relativeLabel(key, today) {
  const d = diffDays(key, today);
  if (d === 0) return "Aujourd'hui";
  if (d === -1) return 'Hier';
  if (d === 1) return 'Demain';
  return fromKey(key).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function countdownLabel(key, today) {
  const d = diffDays(key, today);
  if (d === 0) return "aujourd'hui";
  if (d === 1) return 'demain';
  if (d === -1) return 'hier';
  return d > 0 ? `dans ${d} jours` : `il y a ${-d} jours`;
}
