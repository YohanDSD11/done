import { normalizeState } from '../../storage/schema.js';
import { formatShort, todayKey } from '../../lib/dates.js';

export function buildExport(state) {
  return {
    ...state,
    settings: { ...state.settings, lastExport: new Date().toISOString() },
    exportedAt: new Date().toISOString(),
  };
}

export const exportFileName = () => `done-sauvegarde-${todayKey()}.json`;

export function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Partage natif (iOS : « Enregistrer dans Fichiers », AirDrop, Messages…). Retourne false si indisponible. */
export async function shareJson(data, filename) {
  const file = new File([JSON.stringify(data, null, 2)], filename, { type: 'application/json' });
  if (!navigator.canShare?.({ files: [file] })) return false;
  try {
    await navigator.share({ files: [file], title: 'Sauvegarde Done.' });
  } catch (e) {
    if (e?.name !== 'AbortError') throw e;
  }
  return true;
}

export function parseImport(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("Ce contenu n'est pas du JSON valide.");
  }
  return normalizeState(raw);
}

export function summarize(state) {
  const items = state.killlist.reduce((n, c) => n + c.items.length, 0);
  const todos = state.todos?.length ?? 0;
  return [
    `${state.habits.length} habitude(s)`,
    `${state.killlist.length} catégorie(s) · ${items} case(s)`,
    `${Object.keys(state.logs).length} jour(s) d'historique`,
    `${state.reviews.length} bilan(s)`,
    `${todos} tâche(s) To-Do`,
  ];
}

export const formatExportDate = (iso) => (iso ? formatShort(iso.slice(0, 10)) : 'jamais');
