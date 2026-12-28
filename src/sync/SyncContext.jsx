import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, isCloudConfigured } from './supabaseClient.js';
import { useStore } from '../state/StoreContext.jsx';
import { hasContent, normalizeState } from '../storage/schema.js';
import { mergeStates } from './mergeState.js';
import Sheet from '../components/ui/Sheet.jsx';
import { Field } from '../components/ui/kit.jsx';
import { summarize } from '../features/settings/dataTransfer.js';

const META_KEY = 'done.sync.v1';
const SyncContext = createContext(null);

const loadMeta = () => {
  try {
    return JSON.parse(localStorage.getItem(META_KEY)) ?? {};
  } catch {
    return {};
  }
};
const saveMeta = (m) => localStorage.setItem(META_KEY, JSON.stringify(m));

export function frenchAuthError(error) {
  const m = (error?.message ?? '').toLowerCase();
  if (m.includes('invalid login')) return 'E-mail ou mot de passe incorrect.';
  if (m.includes('already registered')) return 'Un compte existe déjà avec cet e-mail : connecte-toi.';
  if (m.includes('at least')) return 'Mot de passe trop court (6 caractères minimum).';
  if (m.includes('not confirmed')) return 'Adresse e-mail non confirmée : vérifie ta boîte mail.';
  if (m.includes('valid email') || m.includes('invalid format')) return 'Adresse e-mail invalide.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Trop de tentatives, réessaie dans quelques minutes.';
  if (m.includes('fetch') || m.includes('network')) return 'Connexion impossible : vérifie ta connexion Internet.';
  if (m.includes('permission denied') || error?.code === '42501') {
    return 'Accès refusé à la table snapshots dans Supabase (vérifie les droits SQL).';
  }
  if (m.includes('could not find the table') || error?.code === 'PGRST205') {
    return 'Table snapshots introuvable dans Supabase (exécute supabase/schema.sql).';
  }
  return error?.message || 'Une erreur est survenue.';
}

/**
 * Synchronisation "local d'abord" : l'app lit/écrit toujours en local (instantané, hors-ligne) ;
 * si un compte est connecté, un snapshot JSON est réconcilié avec la table `snapshots`
 * (voir supabase/schema.sql). Comparaison à 3 points : version locale, version distante,
 * dernière version connue synchronisée. En cas de modifications des deux côtés, l'utilisateur choisit.
 */
export function SyncProvider({ children }) {
  const { state, replaceAll } = useStore();
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(!isCloudConfigured);
  const [status, setStatus] = useState('idle'); // idle | syncing | error
  const [lastSync, setLastSync] = useState(null);
  const [error, setError] = useState(null);
  const [conflict, setConflict] = useState(null); // { remote }
  const [recovering, setRecovering] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const conflictRef = useRef(null);
  conflictRef.current = conflict;
  const running = useRef(false);
  const again = useRef(false);
  const reconcileRef = useRef(() => {});

  const uid = session?.user?.id ?? null;

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const push = useCallback(async (s) => {
    const { error: err } = await supabase
      .from('snapshots')
      .upsert({ user_id: uid, data: s, updated_at: new Date().toISOString() });
    if (err) throw err;
    saveMeta({ userId: uid, synced: s.updatedAt });
  }, [uid]);

  const pull = useCallback((remote) => {
    replaceAll(remote, { fromCloud: true });
    saveMeta({ userId: uid, synced: remote.updatedAt });
  }, [uid, replaceAll]);

  const reconcile = useCallback(async () => {
    if (!supabase || !uid || conflictRef.current) return;
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    setStatus('syncing');
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('snapshots')
        .select('data')
        .eq('user_id', uid)
        .maybeSingle();
      if (err) throw err;

      const local = stateRef.current;
      const meta = loadMeta();
      const linked = meta.userId === uid;
      const remote = data ? normalizeState(data.data) : null;

      if (!remote) {
        if (hasContent(local)) await push(local);
        else saveMeta({ userId: uid, synced: null });
      } else if (!linked) {
        if (!hasContent(local)) pull(remote);
        else if (local.updatedAt === remote.updatedAt) saveMeta({ userId: uid, synced: remote.updatedAt });
        else setConflict({ remote });
      } else {
        const localChanged = local.updatedAt !== meta.synced;
        const remoteChanged = remote.updatedAt !== meta.synced;
        if (remoteChanged && !localChanged) {
          // Ne pas écraser une saisie faite pendant la requête
          if (stateRef.current.updatedAt === local.updatedAt) pull(remote);
          else again.current = true;
        } else if (localChanged && !remoteChanged) {
          await push(local);
        } else if (localChanged && remoteChanged) {
          if (local.updatedAt === remote.updatedAt) saveMeta({ userId: uid, synced: remote.updatedAt });
          else setConflict({ remote });
        }
      }
      setLastSync(new Date());
      setStatus('idle');
    } catch (e) {
      setStatus('error');
      setError(frenchAuthError(e));
    } finally {
      running.current = false;
      if (again.current) {
        again.current = false;
        setTimeout(() => reconcileRef.current(), 300);
      }
    }
  }, [uid, push, pull]);
  reconcileRef.current = reconcile;

  // Déclencheurs : connexion, modification locale (différée), retour au premier plan, réseau, minuteur.
  useEffect(() => {
    if (ready && uid) reconcile();
  }, [ready, uid, reconcile]);

  useEffect(() => {
    if (!uid) return;
    const t = setTimeout(() => reconcileRef.current(), 1500);
    return () => clearTimeout(t);
  }, [uid, state.updatedAt]);

  useEffect(() => {
    if (!uid) return;
    const onVisible = () => document.visibilityState === 'visible' && reconcileRef.current();
    const onOnline = () => reconcileRef.current();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    const id = setInterval(onVisible, 60000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      clearInterval(id);
    };
  }, [uid]);

  const resolveConflict = async (choice) => {
    const { remote } = conflict;
    setConflict(null);
    try {
      if (choice === 'remote') pull(remote);
      else if (choice === 'merge') {
        const merged = mergeStates(stateRef.current, remote);
        replaceAll(merged, { fromCloud: true });
        await push(merged);
      } else await push(stateRef.current);
      setLastSync(new Date());
    } catch (e) {
      setStatus('error');
      setError(frenchAuthError(e));
    }
  };

  const signIn = async (email, password) => {
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    return { error: err ? frenchAuthError(err) : null };
  };
  const signUp = async (email, password) => {
    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    });
    return { error: err ? frenchAuthError(err) : null, needsConfirm: !err && !data.session };
  };
  const sendReset = async (email) => {
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname,
    });
    return { error: err ? frenchAuthError(err) : null };
  };
  const updatePassword = async (password) => {
    const { error: err } = await supabase.auth.updateUser({ password });
    return { error: err ? frenchAuthError(err) : null };
  };
  const signOut = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem(META_KEY);
    setConflict(null);
    setStatus('idle');
    setLastSync(null);
  };

  const value = useMemo(
    () => ({
      configured: isCloudConfigured,
      ready,
      session,
      status,
      lastSync,
      error,
      signIn,
      signUp,
      signOut,
      sendReset,
      updatePassword,
      syncNow: reconcile,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, session, status, lastSync, error, reconcile],
  );

  return (
    <SyncContext.Provider value={value}>
      {children}

      <Sheet open={!!conflict} onClose={() => {}} title="Données différentes">
        {conflict && (
          <>
            <p className="text-sm text-mute leading-relaxed">
              Cet appareil et ton compte contiennent des données différentes. Choisis la version à conserver ; l'autre
              sera remplacée.
            </p>
            <div className="grid gap-3 text-sm">
              <div className="rounded-xl border border-line p-3">
                <p className="font-medium mb-1">Compte (en ligne)</p>
                <ul className="text-mute text-xs space-y-0.5">
                  {summarize(conflict.remote).map((l) => (
                    <li key={l}>· {l}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-line p-3">
                <p className="font-medium mb-1">Cet appareil</p>
                <ul className="text-mute text-xs space-y-0.5">
                  {summarize(state).map((l) => (
                    <li key={l}>· {l}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="grid gap-2 pt-1">
              <button className="btn btn-primary" onClick={() => resolveConflict('merge')}>
                Fusionner (recommandé)
              </button>
              <button className="btn" onClick={() => resolveConflict('remote')}>
                Garder le compte
              </button>
              <button className="btn" onClick={() => resolveConflict('local')}>
                Garder cet appareil
              </button>
            </div>
          </>
        )}
      </Sheet>

      <RecoverySheet
        open={recovering}
        onClose={() => setRecovering(false)}
        onSubmit={async (pw) => {
          const r = await updatePassword(pw);
          if (!r.error) setRecovering(false);
          return r;
        }}
      />
    </SyncContext.Provider>
  );
}

function RecoverySheet({ open, onClose, onSubmit }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState(null);
  return (
    <Sheet open={open} onClose={onClose} title="Nouveau mot de passe">
      <Field label="Nouveau mot de passe">
        <input
          className="input"
          type="password"
          autoComplete="new-password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
        />
      </Field>
      {err && <p className="text-sm text-danger">{err}</p>}
      <button
        className="btn btn-primary w-full"
        disabled={pw.length < 6}
        onClick={async () => setErr((await onSubmit(pw)).error)}
      >
        Enregistrer
      </button>
    </Sheet>
  );
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync doit être utilisé dans <SyncProvider>');
  return ctx;
}
