import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import Sheet from '../../components/ui/Sheet.jsx';
import { Field, Segmented } from '../../components/ui/kit.jsx';
import { addDays, formatDayMonth } from '../../lib/dates.js';
import { fmtClock, fmtDuration, hmToLabel } from '../../lib/time.js';
import {
  SLEEP_GOAL_MIN,
  buildSleepFromBedtime,
  buildSleepFromDuration,
  sleepDurationBetween,
} from '../../lib/sleep.js';

export function nightRangeLabel(nightDate, today) {
  const prev = addDays(nightDate, -1);
  if (nightDate === today) return `Nuit du ${formatDayMonth(prev)} → ce matin`;
  if (prev.slice(0, 7) === nightDate.slice(0, 7)) {
    return `Nuit du ${Number(prev.slice(8))} → ${formatDayMonth(nightDate)}`;
  }
  return `Nuit du ${formatDayMonth(prev)} → ${formatDayMonth(nightDate)}`;
}

const DUR_PRESETS = [
  { minutes: 360, label: '6h' },
  { minutes: SLEEP_GOAL_MIN, label: '7h30+' },
  { minutes: 540, label: '9h00' },
];

export default function SleepLogSheet({
  open,
  nightDate,
  today,
  loggedSleep,
  suggestedPlan,
  wakePresets = ['06:45', '07:00'],
  onClose,
  onSave,
  onClear,
}) {
  const [mode, setMode] = useState('duration'); // 'duration' | 'bedtime'
  const [wakeTime, setWakeTime] = useState('07:00');
  const [latencyMin, setLatencyMin] = useState(15);
  const [durationPreset, setDurationPreset] = useState(SLEEP_GOAL_MIN); // number or 'custom'
  const [h, setH] = useState('7');
  const [m, setM] = useState('30');
  const [bedTime, setBedTime] = useState('23:30');

  useEffect(() => {
    if (!open) return;
    const w = loggedSleep?.wakeTime || suggestedPlan?.wakeTime || '07:00';
    const lat = loggedSleep?.latencyMin ?? suggestedPlan?.latencyMin ?? 15;
    const mins = loggedSleep?.minutes ?? (suggestedPlan?.cycles === 6 ? 540 : SLEEP_GOAL_MIN);
    const matching = DUR_PRESETS.find((p) => p.minutes === mins);

    setMode('duration');
    setWakeTime(w);
    setLatencyMin(lat);
    setDurationPreset(matching ? matching.minutes : 'custom');
    setH(String(Math.floor(mins / 60)));
    setM(String(mins % 60));
    setBedTime(loggedSleep?.bedTime || '23:30');
  }, [open, nightDate, loggedSleep, suggestedPlan]);

  if (!open) return null;

  const customMin = Number(h || 0) * 60 + Number(m || 0);
  const durationMinutes = durationPreset === 'custom' ? customMin : durationPreset;

  let preview = null;
  if (mode === 'duration') {
    const validDur = durationPreset !== 'custom' || (durationMinutes > 0 && Number(m || 0) < 60);
    if (wakeTime && validDur && durationMinutes > 0) {
      const presetObj = DUR_PRESETS.find((p) => p.minutes === durationMinutes);
      preview = buildSleepFromDuration({
        minutes: durationMinutes,
        label: presetObj ? presetObj.label : fmtDuration(durationMinutes),
        wakeTime,
        latencyMin,
      });
    }
  } else if (bedTime && wakeTime) {
    const raw = sleepDurationBetween(bedTime, wakeTime);
    if (raw > latencyMin) {
      preview = buildSleepFromBedtime({ bedTime, wakeTime, latencyMin });
    }
  }

  const adjLatency = (d) => setLatencyMin((l) => Math.min(90, Math.max(0, l + d)));

  return (
    <Sheet open={open} onClose={onClose} title={nightRangeLabel(nightDate, today)}>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'duration', label: 'Réveil + Durée' },
          { value: 'bedtime', label: 'Coucher → Réveil' },
        ]}
      />

      {mode === 'duration' ? (
        <div className="space-y-4">
          <div>
            <span className="label">Heure de réveil</span>
            <div className="flex items-center gap-2">
              {wakePresets.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setWakeTime(p)}
                  className={`btn btn-sm flex-1 tabular-nums ${wakeTime === p ? 'border-amber/60 text-amber' : ''}`}
                >
                  {hmToLabel(p)}
                </button>
              ))}
              <input
                type="time"
                value={wakeTime}
                onChange={(e) => e.target.value && setWakeTime(e.target.value)}
                aria-label="Heure de réveil"
                className="input h-9 text-sm tabular-nums flex-1 text-center"
              />
            </div>
          </div>

          <div>
            <span className="label">Durée de sommeil</span>
            <div className="grid grid-cols-4 gap-1.5">
              {DUR_PRESETS.map((p) => (
                <button
                  key={p.minutes}
                  type="button"
                  onClick={() => setDurationPreset(p.minutes)}
                  className={`btn btn-sm px-1 tabular-nums ${
                    durationPreset === p.minutes ? 'border-amber/60 text-amber' : ''
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setDurationPreset('custom')}
                className={`btn btn-sm px-1 ${durationPreset === 'custom' ? 'border-amber/60 text-amber' : ''}`}
              >
                Autre
              </button>
            </div>
            {durationPreset === 'custom' && (
              <div className="grid grid-cols-2 gap-3 mt-2.5">
                <Field label="Heures">
                  <input
                    className="input tabular-nums"
                    inputMode="numeric"
                    value={h}
                    onChange={(e) => setH(e.target.value.replace(/\D/g, '').slice(0, 2))}
                  />
                </Field>
                <Field label="Minutes">
                  <input
                    className="input tabular-nums"
                    inputMode="numeric"
                    value={m}
                    onChange={(e) => setM(e.target.value.replace(/\D/g, '').slice(0, 2))}
                  />
                </Field>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Au lit à">
            <input
              type="time"
              className="input tabular-nums"
              value={bedTime}
              onChange={(e) => e.target.value && setBedTime(e.target.value)}
            />
          </Field>
          <Field label="Réveillé à">
            <input
              type="time"
              className="input tabular-nums"
              value={wakeTime}
              onChange={(e) => e.target.value && setWakeTime(e.target.value)}
            />
          </Field>
        </div>
      )}

      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-sm">Temps d'endormissement</p>
          <p className="text-xs text-mute">Sert à calculer ton heure de coucher</p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className="icon-btn border border-line" onClick={() => adjLatency(-5)} aria-label="Moins 5 minutes">
            <Minus size={16} />
          </button>
          <span className="w-14 text-center tabular-nums text-sm">{latencyMin} min</span>
          <button type="button" className="icon-btn border border-line" onClick={() => adjLatency(5)} aria-label="Plus 5 minutes">
            <Plus size={16} />
          </button>
        </div>
      </div>

      {preview && (
        <div className="rounded-xl bg-canvas border border-line px-3.5 py-2.5 text-xs text-mute tabular-nums space-y-1">
          <div className="flex items-center justify-between">
            <span>Au lit calculé :</span>
            <span className="text-amber font-medium">{hmToLabel(preview.bedTime)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Endormissement → réveil :</span>
            <span className="text-ink">
              {hmToLabel(preview.onsetTime)} → {hmToLabel(preview.wakeTime)} ({fmtDuration(preview.minutes)})
            </span>
          </div>
        </div>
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
