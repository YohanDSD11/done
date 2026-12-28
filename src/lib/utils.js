export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Ã‰change l'Ã©lÃ©ment `index` avec son voisin (dir = -1 haut, +1 bas). */
export function moveInArray(list, index, dir) {
  const j = index + dir;
  if (j < 0 || j >= list.length) return;
  [list[index], list[j]] = [list[j], list[index]];
}

/** Parse un nombre saisi Ã  la franÃ§aise ("1 234,5" -> 1234.5). null si invalide. */
export function parseNumber(input) {
  const cleaned = String(input).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}
