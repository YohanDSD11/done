import { useRef, useState } from 'react';
import { ClipboardPaste, Copy, Download, RotateCcw, Share2, Upload } from 'lucide-react';
import { useStore } from '../../state/StoreContext.jsx';
import { useNav } from '../../state/NavContext.jsx';
import ScreenHeader from '../../components/layout/ScreenHeader.jsx';
import Sheet, { ConfirmSheet } from '../../components/ui/Sheet.jsx';
import { Field, Segmented, Switch } from '../../components/ui/kit.jsx';
import { diffDays, formatShort } from '../../lib/dates.js';
import { APP_VERSION } from '../../lib/changelog.js';
import { useChangelog } from '../../components/UpdateManager.jsx';
import { storage } from '../../storage/index.js';
import { useSync } from '../../sync/SyncContext.jsx';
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

function PeriodFields({ period, onChange, today }) {
  const setStart = (start) => {
    const end = period.end && start && start > period.end ? start : period.end;
    onChange({ ...period, start, end });
  };
  const setEnd = (end) => {
    const start = period.start && end && end < period.start ? end : period.start;
    onChange({ ...period, start, end });
  };

  let status;
  if (!period.start && !period.end) {
    status = "Active tant que l'option est activée (sans limite de date).";
  } else if (period.start && today < period.start) {
    status = `Prévue à partir du ${formatShort(period.start)}.`;
  } else if (period.end && today > period.end) {
    status = `Période terminée le ${formatShort(period.end)}.`;
  } else if (period.end) {
    status = `Active aujourd'hui · jusqu'au ${formatShort(period.end)}.`;
  } else {
    status = `Active depuis le ${formatShort(period.start)}.`;
  }

  return (
    <div className="space-y-3 pt-1">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Du (facultatif)">
          <input
            type="date"
            className="input text-sm tabular-nums"
            value={period.start}
            onChange={(e) => setStart(e.target.value)}
          />
        </Field>
        <Field label="Au (facultatif)">
          <input
            type="date"
            className="input text-sm tabular-nums"
            value={period.end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </Field>
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-mute">{status}</p>
        {(period.start || period.end) && (
          <button
            type="button"
            className="text-xs text-amber shrink-0"
            onClick={() => onChange({ ...period, start: '', end: '' })}
          >
            Effacer dates
          </button>
        )}
      </div>
    </div>
  );
}

const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;

export default function SettingsScreen() {
  const { state, actions, replaceAll, resetAll } = useStore();
  const { today } = useNav();
  const sync = useSync();
  const { openChangelog } = useChangelog();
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
  const daysSinceExport = settings.lastExport ? diffDays(today, settings.lastExport.slice(0, 10)) : null;
  const exportStale =
    !sync.session && (daysSinceExport === null ? Object.keys(state.logs).length > 0 : daysSinceExport >= 30);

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

      <Section title="Période allégée">
        <Switch
          checked={settings.reducedPeriod.enabled}
          onChange={(enabled) => actions.updateSettings({ reducedPeriod: { ...settings.reducedPeriod, enabled } })}
          label="Activer une période allégée"
          description="Met en pause les habitudes marquées « Masquer en période allégée » (examens, déplacements, surcharge…)."
        />
        {settings.reducedPeriod.enabled && (
          <PeriodFields
            period={settings.reducedPeriod}
            today={today}
            onChange={(reducedPeriod) => actions.updateSettings({ reducedPeriod })}
          />
        )}
      </Section>

      <Section title="Traitement">
        <Switch
          checked={settings.trackTreatment}
          onChange={(trackTreatment) => actions.updateSettings({ trackTreatment })}
          label="Suivi du traitement"
          description="Active les habitudes de prise de traitement et leur suivi dans l'historique."
        />
        {settings.trackTreatment && (
          <div className="space-y-4 pt-3 border-t border-line">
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
              <p className="text-xs text-mute mt-2">
                Avec 1 prise, l'habitude « seconde prise » (cochée dans sa fiche) disparaît d'Aujourd'hui et des statistiques.
              </p>
            </div>
            <div className="pt-2 border-t border-line space-y-3">
              <Switch
                checked={settings.treatmentPeriod.enabled}
                onChange={(enabled) =>
                  actions.updateSettings({ treatmentPeriod: { ...settings.treatmentPeriod, enabled } })
                }
                label="Limiter à une période"
                description="Masque automatiquement le suivi une fois la date de fin passée."
              />
              {settings.treatmentPeriod.enabled && (
                <PeriodFields
                  period={settings.treatmentPeriod}
                  today={today}
                  onChange={(treatmentPeriod) => actions.updateSettings({ treatmentPeriod })}
                />
              )}
            </div>
          </div>
        )}
      </Section>

      <Section title="Sommeil & Apple Santé">
        <Switch
          checked={!!settings.appleHealthSyncEnabled}
          onChange={(appleHealthSyncEnabled) => actions.updateSettings({ appleHealthSyncEnabled })}
          label="Mode synchro Apple Santé"
          description="Priorise les nuits importées sans déduire une deuxième fois la marge d'endormissement."
        />
        <p className="text-xs text-mute leading-relaxed pt-1">
          {settings.appleHealthSyncEnabled
            ? 'Aucune source Apple Santé connectée depuis ce navigateur web. Le modèle est prêt pour un pont externe ; la saisie et la correction manuelle restent disponibles à tout moment.'
            : `Désactivé : les nuits saisies manuellement (coucher + réveil) déduisent toujours ta marge d'endormissement (${settings.latencyMin} min).`}
        </p>
      </Section>

      <Section title="Données">
        <p className="text-sm text-mute leading-relaxed">
          {sync.configured
            ? 'Tes données sont enregistrées sur cet appareil et synchronisées automatiquement avec ton compte lorsqu’il est connecté. L’export JSON sert de sauvegarde manuelle.'
            : 'Tout est stocké sur cet appareil. L’export JSON sert de sauvegarde manuelle ou de transfert entre appareils.'}
        </p>
        <p className="text-xs text-mute tabular-nums">
          Dernière sauvegarde : <span className="text-ink">{formatExportDate(settings.lastExport)}</span>
          {exportStale && <span className="text-amber"> · pense à exporter de temps en temps</span>}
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
          L'import remplace toutes les données actuelles de cet appareil.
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
        Done<span className="text-amber">.</span> · v{APP_VERSION} · stockage {storage.name} ·{' '}
        <button type="button" onClick={openChangelog} className="underline underline-offset-2 hover:text-ink">
          Nouveautés
        </button>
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
