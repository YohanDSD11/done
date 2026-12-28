import { normalizeState } from './schema.js';

const KEY = 'done.v1';

/**
 * Adaptateur localStorage.
 * Interface commune à tous les adaptateurs : { load(), save(state), clear() }
 */
export const localAdapter = {
  name: 'local',

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? normalizeState(JSON.parse(raw)) : null;
    } catch (e) {
      console.warn('[Done.] Lecture impossible, démarrage à vide.', e);
      return null;
    }
  },

  save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.error('[Done.] Écriture impossible.', e);
      return false;
    }
  },

  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },

  storageKey: KEY,
};
