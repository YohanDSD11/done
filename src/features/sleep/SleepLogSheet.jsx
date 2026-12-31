import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import Sheet from '../../components/ui/Sheet.jsx';
import { Field } from '../../components/ui/kit.jsx';
import { addDays, formatDayMonth } from '../../lib/dates.js';
import { fmtClock, fmtDuration, hmToLabel } from '../../lib/time.js';
import { buildSleepFromBedtime } from '../../lib/sleep.js';

export function nightRangeLabel(nightDate, today) {
  const prev = addDays(nightDate, -1);
  if (nightDate === today) return `Nuit du ${formatDayMonth(prev)} → ce matin`;
  if (prev.slice(0, 7) === nightDate.slice(0, 7)) {
    return `Nuit du ${Number(prev.slice(8))} → ${formatDayMonth(nightDate)}`;
  }
  return `Nuit du ${formatDayMonth(prev)} → ${formatDayMonth(nightDate)}`;
}

export default function SleepLogSheet({
  open,
  nightDate,
  today,
  loggedSleep,
  suggested,
  suggestedPlan,
  defaultLatency = 15,
  appleHealthSyncEnabled = false,
  onClose,
  onSave,
  onClear,
}) {
  const [bedTime, setBedTime] = useState('23:30');
  const [wakeTime, setWakeTime] = useState('07:00');
  const [latencyMin, setLatencyMin] = useState(defaultLatency);

  useEffect(() => {
    if (!open) return;
    const base = suggested || suggestedPlan || {};
    setBedTime(loggedSleep?.bedTime || base.bedTime || '23:30');
    setWakeTime(loggedSleep?.wakeTime || base.wakeTime || '07:00');
    setLatencyMin(loggedSleep?.latencyMin ?? base.latencyMin ?? defaultLatency);
  }, [open, nightDate, loggedSleep, suggested, suggestedPlan, defaultLatency]);

  if (!open) return null;

  const isLegacyOnly = loggedSleep && !loggedSleep.bedTime;
  const isManualOverride = !!appleHealthSyncEnabled || loggedSleep?.source === 'apple_health' || !!loggedSleep?.manualOverride;

  const preview =
    bedTime && wakeTime
      ? buildSleepFromBedtime({
          bedTime,
          wakeTime,
          latencyMin,
          source: 'manual',
          manualOverride: isManualOverride,
        })
      : null;

  const adjLatency = (d) => setLatencyMin((l) => Math.min(90, Math.max(0, l + d)));

  return (
    <Sheet open={open} onClose={onClose} title={nightRangeLabel(nightDate, today)}>
      {isLegacyOnly && (
        <div className="rounded-xl bg-canvas border border-line px-3 py-2 text-xs text-mute">
          Ancienne saisie ({loggedSleep.label || fmtDuration(loggedSleep.minutes)}) : indique coucher et réveil pour
          compléter le relevé.
        </div>
      )}

      {(appleHealthSyncEnabled || loggedSleep?.source === 'apple_health') && (
        <div className="rounded-xl bg-canvas border border-line px-3 py-2 text-xs text-mute">
          {loggedSleep?.source === 'apple_health'
            ? 'Nuit synchronisée Apple Santé. Enregistrer ici créera une correction manuelle prioritaire.'
            : 'Mode synchro Apple Santé activé : aucune source externe connectée, saisie manuelle active.'}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Heure de coucher">
          <input
            type="time"
            className="input tabular-nums text-center"
            value={bedTime}
            onChange={(e) => e.target.value && setBedTime(e.target.value)}
          />
        </Field>
        <Field label="Heure de réveil">
          <input
            type="time"
            className="input tabular-nums text-center"
            value={wakeTime}
            onChange={(e) => e.target.value && setWakeTime(e.target.value)}
          />
        </Field>
      </div>

      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-sm">Marge d'endormissement</p>
          <p className="text-xs text-mute">Toujours déduite du temps au lit en saisie manuelle</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            className="icon-btn border border-line"
            onClick={() => adjLatency(-5)}
            aria-label="Moins 5 minutes"
          >
            <Minus size={16} />
          </button>
          <span className="w-14 text-center tabular-nums text-sm">{latencyMin} min</span>
          <button
            type="button"
            className="icon-btn border border-line"
            onClick={() => adjLatency(5)}
            aria-label="Plus 5 minutes"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      {preview ? (
        <div className="rounded-xl bg-canvas border border-line px-3.5 py-2.5 text-xs text-mute tabular-nums space-y-1">
          <p className="text-ink leading-relaxed">
            {hmToLabel(preview.bedTime)} → {hmToLabel(preview.wakeTime)} ·{' '}
            {fmtDuration(preview.inBedMinutes)} au lit ·{' '}
            <span className="text-moss-soft font-medium">{fmtDuration(preview.minutes)} de sommeil</span>{' '}
            (−{preview.latencyMin} min d'endormissement)
          </p>
          <p className="text-[11px] text-mute">Endormissement estimé : {hmToLabel(preview.onsetTime)}</p>
        </div>
      ) : (
        <p className="text-xs text-danger">
          L'écart entre coucher et réveil doit dépasser {latencyMin} min d'endormissement.
        </p>
      )}

      <div className="flex gap-2 pt-1">
        {loggedSleep && onClear && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              onClear();
              onClose();
            }}
          >
            Effacer
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary flex-1"
          disabled={!preview}
          onClick={() => {
            if (preview) onSave(preview);
            onClose();
          }}
        >
          Enregistrer
        </button>
      </div>
    </Sheet>
  );
}

export { fmtClock };
