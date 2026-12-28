import { createContext, useContext, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import Sheet from './ui/Sheet.jsx';
import { APP_VERSION, CHANGELOG, hasUnseenUpdate, markVersionSeen } from '../lib/changelog.js';

const ChangelogContext = createContext({ openChangelog: () => {} });

export const useChangelog = () => useContext(ChangelogContext);

function isEditingField() {
  const tag = document.activeElement?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/**
 * Détecte les nouvelles versions (service worker ou version.json) quand l'app reste ouverte,
 * recharge automatiquement (ou propose un bouton si l'utilisateur est en train d'écrire),
 * et affiche les notes de mise à jour après passage à une nouvelle version.
 */
export function UpdateManager({ children }) {
  const [open, setOpen] = useState(() => hasUnseenUpdate());
  const [pendingVersion, setPendingVersion] = useState(null);

  useEffect(() => {
    if (!import.meta.env.PROD) return;

    let cancelled = false;
    const applyReload = (targetVersion = 'sw') => {
      try {
        if (sessionStorage.getItem('done.reloadedTo') === targetVersion) {
          setPendingVersion(targetVersion);
          return;
        }
        sessionStorage.setItem('done.reloadedTo', targetVersion);
      } catch {
        /* ignore */
      }
      if (isEditingField()) {
        setPendingVersion(targetVersion);
        return;
      }
      window.location.reload();
    };

    const checkUpdate = async () => {
      try {
        const reg = await navigator.serviceWorker?.getRegistration?.();
        await reg?.update?.().catch(() => {});
      } catch {
        /* ignore */
      }
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (data?.version && data.version !== APP_VERSION) {
          applyReload(data.version);
        }
      } catch {
        /* hors-ligne : ignoré */
      }
    };

    const hadController = Boolean(navigator.serviceWorker?.controller);
    const onControllerChange = () => {
      if (hadController && !cancelled) applyReload('sw');
    };
    navigator.serviceWorker?.addEventListener?.('controllerchange', onControllerChange);

    const onWake = () => {
      if (document.visibilityState === 'visible') checkUpdate();
    };
    const onFocus = () => checkUpdate();
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onFocus);
    const id = setInterval(checkUpdate, 5 * 60 * 1000);
    checkUpdate();

    return () => {
      cancelled = true;
      navigator.serviceWorker?.removeEventListener?.('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onFocus);
      clearInterval(id);
    };
  }, []);

  const close = () => {
    markVersionSeen();
    setOpen(false);
  };

  return (
    <ChangelogContext.Provider value={{ openChangelog: () => setOpen(true) }}>
      {pendingVersion && (
        <div className="sticky top-0 z-40 bg-surface/95 backdrop-blur border-b border-amber/40 px-4 py-2.5 flex items-center justify-between gap-3">
          <p className="text-xs text-ink">Une mise à jour est disponible.</p>
          <button
            className="btn btn-primary btn-sm shrink-0 h-8"
            onClick={() => window.location.reload()}
          >
            <RefreshCw size={13} /> Actualiser
          </button>
        </div>
      )}

      {children}

      <Sheet open={open} onClose={close} title={`Nouveautés · v${APP_VERSION}`}>
        {CHANGELOG.map((entry) => (
          <div key={entry.version} className="space-y-2">
            {CHANGELOG.length > 1 && <p className="text-xs font-medium text-amber">{entry.title}</p>}
            <ul className="space-y-2 text-sm text-mute leading-relaxed">
              {entry.items.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="text-amber shrink-0">·</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <button className="btn btn-primary w-full" onClick={close}>
          C'est noté
        </button>
      </Sheet>
    </ChangelogContext.Provider>
  );
}
