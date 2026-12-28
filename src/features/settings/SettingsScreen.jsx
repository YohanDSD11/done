import { useRef, useState } from 'react';
import { ClipboardPaste, Copy, Download, RotateCcw, Share2, Upload } from 'lucide-react';
import { useStore } from '../../state/StoreContext.jsx';
import ScreenHeader from '../../components/layout/ScreenHeader.jsx';
import Sheet, { ConfirmSheet } from '../../components/ui/Sheet.jsx';
import { Segmented, Switch } from '../../components/ui/kit.jsx';
import { storage } from '../../storage/index.js';
import AccountSection from './AccountSection.jsx';
import {
  buildExport,
  downloadJson,
  exportFileName,
  formatExportDate,
  parseImport,
  shareJson,
  summarize,
} from './dataTransfer.js';

function Section({ title, children }) {
  return (
    <section className="mb-7">
      <h2 className="section-title mb-2.5 px-0.5">{title}</h2>
      <div className="card p-4 space-y-4">{children}</div>
    </section>
  );
}

const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;

export default function SettingsScreen() {
  const { state, actions, replaceAll, resetAll } = useStore();
  const { settings } = state;
  const fileRef = useRef(null);
  const [pending, setPending] = useState(null); // état importé en attente de confirmation
  const [paste, setPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [msg, setMsg] = useState(null); // { kind: 'ok' | 'error', text }

  const flash = (kind, text) => {
    setMsg({ kind, text });
    setTimeout(() => setMsg(null), 5000);
  };

  const markExported = () => actions.updateSettings({ lastExport: new Date().toISOString() });

  const onDownload = () => {
    downloadJson(buildExport(state), exportFileName());
    markExported();
    flash('ok', 'Sauvegarde téléchargée.');
  };
  const onShare = async () => {
    try {
      if (await shareJson(buildExport(state), exportFileName())) markExported();
      else flash('error', 'Le partage de fichier n’est pas disponible ici : utilise Télécharger ou Copier.');
    } catch {
      flash('error', 'Le partage a échoué.');
    }
  };
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(buildExport(state), null, 2));
      markExported();
      flash('ok', 'Sauvegarde copiée dans le presse-papiers.');
    } catch {
      flash('error', 'Copie impossible : utilise Télécharger.');
    }
  };

  const tryImport = (text) => {
    try {
      setPending(parseImport(text));
      setPaste(false);
      setPasteText('');
    } catch (e) {
      flash('error', e.message);
    }
  };
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) tryImport(await file.text());
  };

  const canShareFiles = typeof navigator.canShare === 'function';

  return (
    <>
      <ScreenHeader title="Réglages" />

      {msg && (
        <div
          role="status"
          className={`mb-5 rounded-xl border px-4 py-3 text-sm animate-fade ${
            msg.kind === 'ok' ? 'border-moss bg-moss/20 text-ink' : 'border-danger/50 bg-danger/10 text-ink'
          }`}
        >
          {msg.text}
        </div>
      )}

      <Section title="Compte">
        <AccountSection />
      </Section>

      <Section title="Mode">
        <Segmented
          value={settings.mode}
          onChange={(mode) => actions.updateSettings({ mode })}
          options={[
            { value: 'bts', label: 'Mode BTS' },
            { value: 'post', label: 'Mode Post-BTS' },
          ]}
        />
        <p className="text-xs text-mute -mt-1">
          Le Mode Post-BTS affiche les habitudes liées au sport. En Mode BTS, elles sont masquées.
        </p>
        {settings.mode === 'bts' && (
          <Switch
            checked={settings.showSportInBts}
            onChange={(showSportInBts) => actions.updateSettings({ showSportInBts })}
            label="Afficher le sport en Mode BTS"
            description="Optionnel pendant le BTS"
          />
        )}
      </Section>

      <Section title="Traitement">
        <div>
          <span className="label">Prises par jour</span>
          <Segmented
            value={settings.dosesPerDay}
            onChange={(dosesPerDay) => actions.updateSettings({ dosesPerDay })}
            options={[
              { value: 1, label: '1 prise' },
              { value: 2, label: '2 prises' },
            ]}
          />
        </div>
        <p className="text-xs text-mute -mt-1">
          Avec 1 prise, l'habitude « seconde prise » (cochée dans sa fiche) disparaît d'Aujourd'hui et des statistiques.
        </p>
      </Section>

      <Section title="Données">
        <p className="text-sm text-mute leading-relaxed">
          Tout est stocké sur cet appareil. Pour passer du PC à l'iPhone sans compte (ou sauvegarder),
          exporte puis importe le fichier JSON.
        </p>
        <p className="text-xs text-mute tabular-nums">
          Dernière sauvegarde : <span className="text-ink">{formatExportDate(settings.lastExport)}</span>
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button className="btn" onClick={onDownload}>
            <Download size={16} /> Exporter
          </button>
          {canShareFiles ? (
            <button className="btn" onClick={onShare}>
              <Share2 size={16} /> Partager
            </button>
          ) : (
            <button className="btn" onClick={onCopy}>
              <Copy size={16} /> Copier
            </button>
          )}
        </div>
        {canShareFiles && (
          <button className="btn w-full" onClick={onCopy}>
            <Copy size={16} /> Copier le JSON
          </button>
        )}

        <div className="border-t border-line pt-4 grid grid-cols-2 gap-2">
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> Importer
          </button>
          <button className="btn" onClick={() => setPaste(true)}>
            <ClipboardPaste size={16} /> Coller
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={onFile} />
        </div>
        <p className="text-xs text-mute -mt-1">
          L'import remplace toutes les données actuelles. C'est aussi ici que tu charges ton modèle de départ.
        </p>
      </Section>

      <Section title="Zone sensible">
        <button className="btn btn-danger w-full" onClick={() => setResetOpen(true)}>
          <RotateCcw size={16} /> Réinitialiser toutes les données
        </button>
      </Section>

      {isIos && !isStandalone && (
        <Section title="Installer sur l'iPhone">
          <p className="text-sm text-mute leading-relaxed">
            Dans Safari : touche <span className="text-ink">Partager</span>, puis{' '}
            <span className="text-ink">Sur l'écran d'accueil</span>. L'app s'ouvre alors en plein écran, hors-ligne.
          </p>
        </Section>
      )}

      <p className="text-center text-xs text-mute pb-2">
        Done<span className="text-amber">.</span> · v1.0 · stockage {storage.name}
      </p>

      <Sheet open={paste} onClose={() => setPaste(false)} title="Coller une sauvegarde">
        <textarea
          className="w-full h-44 resize-none rounded-xl bg-canvas border border-line p-3 text-ink font-mono text-xs focus:outline-none focus:border-amber/60"
          placeholder="Colle ici le JSON exporté…"
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
        />
        <button className="btn btn-primary w-full" disabled={!pasteText.trim()} onClick={() => tryImport(pasteText)}>
          Continuer
        </button>
      </Sheet>

      <Sheet open={!!pending} onClose={() => setPending(null)} title="Remplacer les données ?">
        {pending && (
          <>
            <p className="text-sm text-mute leading-relaxed">
              Les données actuelles de cet appareil seront remplacées par :
            </p>
            <ul className="text-sm space-y-1 tabular-nums">
              {summarize(pending).map((l) => (
                <li key={l} className="text-ink">
                  · {l}
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button className="btn" onClick={() => setPending(null)}>
                Annuler
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  replaceAll(pending);
                  setPending(null);
                  flash('ok', 'Données importées.');
                }}
              >
                Remplacer
              </button>
            </div>
          </>
        )}
      </Sheet>

      <ConfirmSheet
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetAll();
          flash('ok', 'Données réinitialisées.');
        }}
        title="Tout effacer ?"
        message="Habitudes, historique, Kill-List et bilans seront supprimés de cet appareil. Pense à exporter une sauvegarde avant : cette action est définitive."
        confirmLabel="Tout effacer"
      />
    </>
  );
}
