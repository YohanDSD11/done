import { useState } from 'react';
import { Minus, Moon, Pencil, Plus, Target } from 'lucide-react';
import { useStore } from '../../state/StoreContext.jsx';
import { useNav } from '../../state/NavContext.jsx';
import ScreenHeader from '../../components/layout/ScreenHeader.jsx';
import DayNav from '../../components/ui/DayNav.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import { Field, Segmented } from '../../components/ui/kit.jsx';
import { addDays, formatDayMonth } from '../../lib/dates.js';
import { fmtClock, fmtDuration, hmToLabel } from '../../lib/time.js';
import { SLEEP_GOAL_MIN, sleepDurationBetween, sleepPlan } from '../../lib/sleep.js';

function CycleCard({ plan, selected, onSelect }) {
  return (
    <button
      onClick={onSelect}
      aria-pressed={selected}
      className={`card p-5 text-left w-full transition-colors duration-200 ${selected ? 'border-amber/50' : 'hover:bg-raised'}`}
    >
      <div className="flex items-center justify-between">
        <span className="font-medium">
          {plan.cycles} cycles <span className="text-mute font-normal">· {fmtDuration(plan.dur)} de sommeil</span>
        </span>
        {selected && (
          <span className="inline-flex items-center gap-1 text-[11px] text-amber">
            <Target size={12} /> Objectif
          </span>
        )}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-mute">Au lit · écrans coupés</p>
          <p className="text-3xl font-semibold tabular-nums tracking-tight mt-1 text-amber">{fmtClock(plan.bed)}</p>
        </div>
        <div>
          <p className="text-xs text-mute">Endormissement visé</p>
          <p className="text-3xl font-semibold tabular-nums tracking-tight mt-1">{fmtClock(plan.onset)}</p>
        </div>
      </div>
    </button>
  );
}

function nightLabel(night, today) {
  const prev = addDays(night, -1);
  if (night === today) return `Nuit du ${formatDayMonth(prev)} → ce matin`;
  if (night === addDays(today, -1)) return `Nuit du ${formatDayMonth(prev)} → hier matin`;
  return `Nuit du ${formatDayMonth(prev)} → ${formatDayMonth(night)}`;
}

export default function SleepScreen() {
  const { state, actions } = useStore();
  const { today } = useNav();
  const { settings } = state;
  const [night, setNight] = useState(today); // date du réveil (matin)
  const [custom, setCustom] = useState(false);
  const [customMode, setCustomMode] = useState('duration'); // 'duration' | 'times'
  const [h, setH] = useState(7);
  const [m, setM] = useState(0);
  const [bedTime, setBedTime] = useState('23:30');
  const [actualWake, setActualWake] = useState(settings.wakeTime);

  const [editPresets, setEditPresets] = useState(false);
  const [p1, setP1] = useState(settings.wakePresets[0] ?? '06:45');
  const [p2, setP2] = useState(settings.wakePresets[1] ?? '07:00');

  const plans = [5, 6].map((c) => sleepPlan(settings.wakeTime, c, settings.latencyMin));
  const logged = state.logs[night]?.sleep ?? null;

  const isPreset = settings.wakePresets.includes(settings.wakeTime);
  const setLatency = (d) =>
    actions.updateSettings({ latencyMin: Math.min(60, Math.max(0, settings.latencyMin + d)) });

  const log = (minutes, label) => actions.setSleep(night, { minutes, label });
  const go = (delta) => setNight(delta === 0 ? today : addDays(night, delta));

  const customMinutes = customMode === 'times' ? sleepDurationBetween(bedTime, actualWake) : Number(h) * 60 + Number(m);
  const canSaveCustom =
    customMode === 'times' ? Boolean(bedTime && actualWake && customMinutes > 0) : customMinutes > 0 && Number(m) < 60;

  return (
    <>
      <ScreenHeader title="Sommeil" subtitle="Calculateur par cycles de 1h30" />

      <section className="card p-4 mb-4">
        <div className="flex items-center justify-between mb-1.5">
          <span className="label mb-0">À quelle heure te réveilles-tu ?</span>
          <button
            className="text-xs text-mute hover:text-ink inline-flex items-center gap-1"
            onClick={() => {
              setP1(settings.wakePresets[0] ?? '06:45');
              setP2(settings.wakePresets[1] ?? '07:00');
              setEditPresets(true);
            }}
          >
            <Pencil size={12} /> Modifier raccourcis
          </button>
        </div>
        <div className="flex items-center gap-2">
          {settings.wakePresets.map((p) => (
            <button
              key={p}
              onClick={() => actions.updateSettings({ wakeTime: p })}
              className={`btn flex-1 tabular-nums ${settings.wakeTime === p ? 'border-amber/60 text-amber' : ''}`}
            >
              {hmToLabel(p)}
            </button>
          ))}
          <input
            type="time"
            value={settings.wakeTime}
            onChange={(e) => e.target.value && actions.updateSettings({ wakeTime: e.target.value })}
            aria-label="Heure de réveil libre"
            className={`input tabular-nums flex-1 text-center ${isPreset ? '' : 'border-amber/60 text-amber'}`}
          />
        </div>
        <div className="mt-4 flex items-center justify-between">
          <div>
            <p className="text-sm">Marge d'endormissement</p>
            <p className="text-xs text-mute">Temps estimé pour s'endormir une fois au lit</p>
          </div>
          <div className="flex items-center gap-1">
            <button className="icon-btn border border-line" onClick={() => setLatency(-5)} aria-label="Moins 5 minutes">
              <Minus size={16} />
            </button>
            <span className="w-14 text-center tabular-nums text-sm">{settings.latencyMin} min</span>
            <button className="icon-btn border border-line" onClick={() => setLatency(5)} aria-label="Plus 5 minutes">
              <Plus size={16} />
            </button>
          </div>
        </div>
      </section>

      <div className="space-y-3">
        {plans.map((p) => (
          <CycleCard
            key={p.cycles}
            plan={p}
            selected={settings.targetCycles === p.cycles}
            onSelect={() => actions.updateSettings({ targetCycles: p.cycles })}
          />
        ))}
      </div>
      <p className="text-xs text-mute mt-2.5 px-1">
        Touche une carte pour en faire ton objectif : l'heure cible s'affiche dans Aujourd'hui sur l'habitude liée au coucher.
      </p>

      <section className="mt-8">
        <h2 className="section-title mb-1 px-0.5">Enregistrer une nuit passée</h2>
        <p className="text-xs text-mute mb-3 px-0.5">
          Note combien tu as dormi la nuit dernière (chaque nuit est rattachée au jour du réveil dans l'Historique).
        </p>
        <DayNav
          date={night}
          today={today}
          onChange={go}
          prevLabel="Nuit précédente"
          nextLabel="Nuit suivante"
          labelOverride={nightLabel(night, today)}
        />
        <div className="card p-4 mt-3">
          <div className="flex items-center gap-2.5 mb-3.5 text-sm">
            <Moon size={16} className="text-amber" />
            {logged ? (
              <span>
                Durée enregistrée : <span className="font-medium tabular-nums">{logged.label || fmtDuration(logged.minutes)}</span>
              </span>
            ) : (
              <span className="text-mute">Pas encore de nuit enregistrée pour ce réveil</span>
            )}
          </div>
          <div className="grid grid-cols-[1.5fr_1fr_1fr] gap-2">
            <button
              className={`btn whitespace-nowrap px-2 ${logged?.label === '7h30+' ? 'bg-moss border-moss' : ''}`}
              onClick={() => log(SLEEP_GOAL_MIN, '7h30+')}
            >
              7h30+ validé
            </button>
            <button
              className={`btn ${logged?.label === '6h' ? 'border-amber/60 text-amber' : ''}`}
              onClick={() => log(360, '6h')}
            >
              6h
            </button>
            <button
              className={`btn ${logged && !['7h30+', '6h'].includes(logged.label) ? 'border-amber/60 text-amber' : ''}`}
              onClick={() => {
                setActualWake(settings.wakeTime);
                setCustom(true);
              }}
            >
              Autre…
            </button>
          </div>
          {logged && (
            <button className="mt-3 text-xs text-mute underline underline-offset-2" onClick={() => actions.setSleep(night, null)}>
              Effacer cette nuit
            </button>
          )}
        </div>
      </section>

      <Sheet open={custom} onClose={() => setCustom(false)} title="Durée de la nuit">
        <Segmented
          value={customMode}
          onChange={setCustomMode}
          options={[
            { value: 'duration', label: 'Durée directe' },
            { value: 'times', label: 'Coucher → Réveil' },
          ]}
        />
        {customMode === 'duration' ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Heures">
              <input className="input tabular-nums" inputMode="numeric" value={h} onChange={(e) => setH(e.target.value.replace(/\D/g, '').slice(0, 2))} />
            </Field>
            <Field label="Minutes">
              <input className="input tabular-nums" inputMode="numeric" value={m} onChange={(e) => setM(e.target.value.replace(/\D/g, '').slice(0, 2))} />
            </Field>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Endormi vers">
                <input type="time" className="input tabular-nums" value={bedTime} onChange={(e) => setBedTime(e.target.value)} />
              </Field>
              <Field label="Réveillé à">
                <input type="time" className="input tabular-nums" value={actualWake} onChange={(e) => setActualWake(e.target.value)} />
              </Field>
            </div>
            <p className="text-sm text-mute tabular-nums">
              Durée calculée : <span className="text-ink font-medium">{fmtDuration(customMinutes)}</span>
            </p>
          </div>
        )}
        <button
          className="btn btn-primary w-full"
          disabled={!canSaveCustom}
          onClick={() => {
            log(customMinutes, fmtDuration(customMinutes));
            setCustom(false);
          }}
        >
          Enregistrer
        </button>
      </Sheet>

      <Sheet open={editPresets} onClose={() => setEditPresets(false)} title="Raccourcis de réveil">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Raccourci 1">
            <input type="time" className="input tabular-nums" value={p1} onChange={(e) => setP1(e.target.value)} />
          </Field>
          <Field label="Raccourci 2">
            <input type="time" className="input tabular-nums" value={p2} onChange={(e) => setP2(e.target.value)} />
          </Field>
        </div>
        <button
          className="btn btn-primary w-full"
          disabled={!p1 || !p2}
          onClick={() => {
            const next = p1 === p2 ? [p1] : [p1, p2];
            actions.updateSettings({ wakePresets: next, wakeTime: next[0] });
            setEditPresets(false);
          }}
        >
          Enregistrer
        </button>
      </Sheet>
    </>
  );
}
