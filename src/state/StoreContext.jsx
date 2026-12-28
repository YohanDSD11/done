import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { storage } from '../storage/index.js';
import { createEmptyState, hasContent, normalizeState } from '../storage/schema.js';
import { createActions } from './actions.js';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, setState] = useState(() => {
    const s = storage.load() ?? createEmptyState();
    if (!s.updatedAt && hasContent(s)) s.updatedAt = new Date().toISOString();
    return s;
  });
  const latest = useRef(state);
  const dirty = useRef(false);
  const skipSave = useRef(false);
  const timer = useRef(null);
  latest.current = state;

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (dirty.current) {
      storage.save(latest.current);
      dirty.current = false;
    }
  }, []);

  // Sauvegarde différée (200 ms) + immédiate quand l'app passe en arrière-plan.
  const isFirst = useRef(true);
  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    dirty.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 200);
  }, [state, flush]);

  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    // Synchronisation entre onglets du même navigateur (sans ré-émettre vers localStorage)
    const onStorage = (e) => {
      if (e.key === storage.storageKey && e.newValue) {
        try {
          clearTimeout(timer.current);
          dirty.current = false;
          skipSave.current = true;
          setState(normalizeState(JSON.parse(e.newValue)));
        } catch {
          /* ignore */
        }
      }
    };
    window.addEventListener('storage', onStorage);
    // Demande au navigateur de ne pas purger les données (utile sur iOS)
    navigator.storage?.persist?.().catch(() => {});
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('storage', onStorage);
    };
  }, [flush]);

  const update = useCallback((mutator) => {
    setState((prev) => {
      const next = structuredClone(prev);
      mutator(next);
      next.updatedAt = new Date().toISOString();
      return next;
    });
  }, []);

  const actions = useMemo(() => createActions(update), [update]);

  // fromCloud : on conserve l'horodatage du compte ; sinon c'est une modification locale (import).
  const replaceAll = useCallback((next, { fromCloud = false } = {}) => {
    const s = normalizeState(next);
    if (!fromCloud) s.updatedAt = new Date().toISOString();
    setState(s);
  }, []);
  const resetAll = useCallback(() => {
    const s = createEmptyState();
    s.updatedAt = new Date().toISOString();
    setState(s);
  }, []);

  const value = useMemo(
    () => ({ state, actions, replaceAll, resetAll }),
    [state, actions, replaceAll, resetAll],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore doit être utilisé dans <StoreProvider>');
  return ctx;
}
