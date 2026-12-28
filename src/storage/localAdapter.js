import { normalizeState } from './schema.js';

const KEY = 'done.v2';
const LEGACY_KEY = 'done.v1';

/**
 * Adaptateur localStorage.
 * Interface commune à tous les adaptateurs : { load(), save(state), clear() }
 */
export const localAdapter = {
  name: 'local',

  load() {
    try {
      const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY);
      if (!raw) return null;
      const state = normalizeState(JSON.parse(raw));
      if (!localStorage.getItem(KEY)) this.save(state);
      return state;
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
      localStorage.removeItem(LEGACY_KEY);
    } catch {
      /* ignore */
    }
  },

  storageKey: KEY,
};
