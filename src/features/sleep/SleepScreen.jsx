import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Minus, Moon, Pencil, Plus, Target } from 'lucide-react';
import { useStore } from '../../state/StoreContext.jsx';
import { useNav } from '../../state/NavContext.jsx';
import ScreenHeader from '../../components/layout/ScreenHeader.jsx';
import DayNav from '../../components/ui/DayNav.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import { Field } from '../../components/ui/kit.jsx';
import { addDays, formatDayMonth } from '../../lib/dates.js';
import { fmtClock, fmtDuration, hmToLabel } from '../../lib/time.js';
import { firstLogKey } from '../../lib/stats.js';
import {
  buildSleepFromBedtime,
  effectiveBedPlan,
  sleepPlan,
  suggestedSleepInputs,
} from '../../lib/sleep.js';
import SleepLogSheet, { nightRangeLabel } from './SleepLogSheet.jsx';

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
            <Target size={12} /> Choisi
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

function eveningLabel(eveningDate, today) {
  const wakeDay = addDays(eveningDate, 1);
  if (eveningDate === today) return `Ce soir (${formatDayMonth(eveningDate)} → réveil demain)`;
  if (eveningDate === addDays(today, 1)) return `Demain soir (${formatDayMonth(eveningDate)})`;
  return `Soir du ${formatDayMonth(eveningDate)} (réveil ${formatDayMonth(wakeDay)})`;
}

export default function SleepScreen() {
  const { state, actions } = useStore();
  const { today } = useNav();
  const { settings } = state;

  // Partie 1 : Calculateur indépendant (ne modifie aucun jour tant qu'on n'applique pas)
  const [planEvening, setPlanEvening] = useState(today);
  const savedForEvening = state.logs[planEvening]?.bedPlan ?? null;
  const activeForEvening = effectiveBedPlan(state, planEvening);

  const [simWake, setSimWake] = useState(activeForEvening.wakeTime);
  const [simLatency, setSimLatency] = useState(activeForEvening.latencyMin);
  const [simCycles, setSimCycles] = useState(activeForEvening.cycles);

  useEffect(() => {
    const p = effectiveBedPlan(state, planEvening);
    setSimWake(p.wakeTime);
    setSimLatency(p.latencyMin);
    setSimCycles(p.cycles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planEvening]);

  // Partie 2 : Logger / modifier une nuit passée
  const [night, setNight] = useState(today);
  const [sheetOpen, setSheetOpen] = useState(false);

  const [editPresets, setEditPresets] = useState(false);
  const [p1, setP1] = useState(settings.wakePresets[0] ?? '06:45');
  const [p2, setP2] = useState(settings.wakePresets[1] ?? '07:00');

  const plans = [5, 6].map((c) => sleepPlan(simWake, c, simLatency));
  const simSelectedPlan = sleepPlan(simWake, simCycles, simLatency);
  const matchesEvening =
    activeForEvening.wakeTime === simWake &&
    activeForEvening.latencyMin === simLatency &&
    activeForEvening.cycles === simCycles;
  const matchesDefault =
    settings.wakeTime === simWake &&
    settings.latencyMin === simLatency &&
    settings.targetCycles === simCycles;

  const isPreset = settings.wakePresets.includes(simWake);
  const adjSimLatency = (d) => setSimLatency((l) => Math.min(60, Math.max(0, l + d)));

  const logged = state.logs[night]?.sleep ?? null;
  const sug = useMemo(
    () => suggestedSleepInputs(state, night),
    [state.logs, state.settings.wakeTime, state.settings.targetCycles, state.settings.latencyMin, night],
  );
  const [quickBed, setQuickBed] = useState(sug.bedTime);
  const [quickWake, setQuickWake] = useState(sug.wakeTime);
  const [quickLatency, setQuickLatency] = useState(sug.latencyMin);

  useEffect(() => {
    setQuickBed(sug.bedTime);
    setQuickWake(sug.wakeTime);
    setQuickLatency(sug.latencyMin);
  }, [night, sug.bedTime, sug.wakeTime, sug.latencyMin]);

  const firstKey = firstLogKey(state);
  const missingNights = firstKey
    ? Array.from({ length: 7 }, (_, i) => addDays(today, -i)).filter(
        (k) => k >= firstKey && !state.logs[k]?.sleep,
      )
    : [];

  const quickPreview =
    quickBed && quickWake
      ? buildSleepFromBedtime({
          bedTime: quickBed,
          wakeTime: quickWake,
          latencyMin: quickLatency,
          source: 'manual',
          manualOverride: !!settings.appleHealthSyncEnabled,
        })
      : null;

  const badge =
    logged?.source === 'apple_health'
      ? { label: 'Apple Santé', cls: 'text-moss-soft border-moss/40 bg-moss/15' }
      : logged?.manualOverride
        ? { label: 'Modifié', cls: 'text-amber border-amber/40 bg-amber/10' }
        : logged && settings.appleHealthSyncEnabled
          ? { label: 'Manuel', cls: 'text-mute border-line bg-canvas' }
          : null;

  return (
    <>
      <ScreenHeader title="Sommeil" subtitle="Calculateur par cycles de 1h30" />

      <section className="card p-4 mb-4">
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-line">
          <button
            className="icon-btn h-8 w-8"
            onClick={() => setPlanEvening((d) => addDays(d, -1))}
            aria-label="Soir précédent"
          >
            <ChevronLeft size={17} />
          </button>
          <span className="text-xs sm:text-[13px] font-medium text-ink text-center">
            {eveningLabel(planEvening, today)}
          </span>
          <button
            className="icon-btn h-8 w-8"
            onClick={() => setPlanEvening((d) => addDays(d, 1))}
            aria-label="Soir suivant"
          >
            <ChevronRight size={17} />
          </button>
        </div>

        <div className="flex items-center justify-between mb-1.5">
          <span className="label mb-0">Heure de réveil souhaitée</span>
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
              onClick={() => setSimWake(p)}
              className={`btn flex-1 tabular-nums ${simWake === p ? 'border-amber/60 text-amber' : ''}`}
            >
              {hmToLabel(p)}
            </button>
          ))}
          <input
            type="time"
            value={simWake}
            onChange={(e) => e.target.value && setSimWake(e.target.value)}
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
            <button className="icon-btn border border-line" onClick={() => adjSimLatency(-5)} aria-label="Moins 5 minutes">
              <Minus size={16} />
            </button>
            <span className="w-14 text-center tabular-nums text-sm">{simLatency} min</span>
            <button className="icon-btn border border-line" onClick={() => adjSimLatency(5)} aria-label="Plus 5 minutes">
              <Plus size={16} />
            </button>
          </div>
        </div>
      </section>

      <div className="space-y-3">
        {plans.map((p) => (
          <CycleCard key={p.cycles} plan={p} selected={simCycles === p.cycles} onSelect={() => setSimCycles(p.cycles)} />
        ))}
      </div>

      <div className="card p-3.5 mt-3 space-y-2.5">
        {matchesEvening && savedForEvening ? (
          <p className="text-xs text-moss-soft flex items-center gap-1.5 tabular-nums">
            <Check size={14} strokeWidth={2.5} />
            Cible enregistrée pour ce soir : au lit à {fmtClock(simSelectedPlan.bed)} (réveil {hmToLabel(simWake)}).
          </p>
        ) : (
          <button
            className="btn btn-primary w-full tabular-nums"
            onClick={() =>
              actions.setBedPlan(planEvening, { wakeTime: simWake, cycles: simCycles, latencyMin: simLatency })
            }
          >
            Appliquer à {planEvening === today ? 'ce soir' : formatDayMonth(planEvening)} (au lit {fmtClock(simSelectedPlan.bed)})
          </button>
        )}
        <div className="flex items-center justify-between gap-2 text-xs text-mute">
          {!matchesDefault ? (
            <button
              className="hover:text-ink underline underline-offset-2"
              onClick={() =>
                actions.updateSettings({ wakeTime: simWake, targetCycles: simCycles, latencyMin: simLatency })
              }
            >
              Enregistrer par défaut
            </button>
          ) : (
            <span>Correspond à tes valeurs par défaut.</span>
          )}
          {savedForEvening && (
            <button
              className="hover:text-ink underline underline-offset-2 ml-auto"
              onClick={() => {
                actions.setBedPlan(planEvening, null);
                setSimWake(settings.wakeTime);
                setSimLatency(settings.latencyMin);
                setSimCycles(settings.targetCycles);
              }}
            >
              Revenir au défaut
            </button>
          )}
        </div>
      </div>

      <section className="mt-8">
        <h2 className="section-title mb-1 px-0.5">Enregistrer une nuit passée</h2>
        <p className="text-xs text-mute mb-3 px-0.5">
          Chaque nuit est classée au matin du réveil. Navigue vers un jour oublié pour le compléter ou le modifier.
        </p>

        {missingNights.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap mb-3">
            <span className="text-xs text-mute mr-1">Non renseignées :</span>
            {missingNights.map((k) => (
              <button
                key={k}
                onClick={() => setNight(k)}
                className={`h-7 px-2.5 rounded-full text-xs border transition-colors duration-150 ${
                  night === k ? 'border-amber/60 bg-raised text-amber' : 'border-line text-mute hover:text-ink'
                }`}
              >
                {k === today ? 'Ce matin' : formatDayMonth(k)}
              </button>
            ))}
          </div>
        )}

        <DayNav
          date={night}
          today={today}
          onChange={(d) => setNight(d === 0 ? today : addDays(night, d))}
          prevLabel="Nuit précédente"
          nextLabel="Nuit suivante"
          labelOverride={nightRangeLabel(night, today)}
        />

        <div className="card p-4 mt-3 space-y-3">
          {logged ? (
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 text-sm min-w-0">
                <Moon size={16} className="text-moss-soft mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium tabular-nums">
                      {logged.label || fmtDuration(logged.minutes)}
                      {logged.bedTime && logged.wakeTime && (
                        <span className="text-mute font-normal">
                          {' '}
                          · {hmToLabel(logged.bedTime)} → {hmToLabel(logged.wakeTime)}
                        </span>
                      )}
                    </p>
                    {badge && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border ${badge.cls}`}>
                        {badge.label}
                      </span>
                    )}
                  </div>
                  {logged.onsetTime ? (
                    <p className="text-xs text-mute mt-0.5 tabular-nums">
                      {logged.inBedMinutes ? `${fmtDuration(logged.inBedMinutes)} au lit · ` : ''}
                      Endormissement {hmToLabel(logged.onsetTime)} · marge {logged.latencyMin ?? 0} min
                    </p>
                  ) : (
                    <p className="text-xs text-mute mt-0.5 tabular-nums">
                      Durée enregistrée : {logged.label || fmtDuration(logged.minutes)}
                    </p>
                  )}
                </div>
              </div>
              <button className="btn btn-sm shrink-0" onClick={() => setSheetOpen(true)}>
                <Pencil size={13} /> Modifier
              </button>
            </div>
          ) : (
            <>
              {settings.appleHealthSyncEnabled && (
                <p className="text-[11px] text-mute">
                  Mode synchro Apple Santé activé · en attente de source externe (saisie manuelle active).
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="label">Heure de coucher</span>
                  <input
                    type="time"
                    value={quickBed}
                    onChange={(e) => e.target.value && setQuickBed(e.target.value)}
                    aria-label="Heure de coucher"
                    className="input h-10 text-sm tabular-nums text-center"
                  />
                </label>
                <label className="block">
                  <span className="label">Heure de réveil</span>
                  <input
                    type="time"
                    value={quickWake}
                    onChange={(e) => e.target.value && setQuickWake(e.target.value)}
                    aria-label="Heure de réveil"
                    className="input h-10 text-sm tabular-nums text-center"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between text-xs pt-0.5">
                <span className="text-mute">Marge d'endormissement</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="icon-btn h-7 w-7 border border-line"
                    onClick={() => setQuickLatency((l) => Math.max(0, l - 5))}
                    aria-label="Moins 5 minutes"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="w-12 text-center tabular-nums text-ink">{quickLatency} min</span>
                  <button
                    type="button"
                    className="icon-btn h-7 w-7 border border-line"
                    onClick={() => setQuickLatency((l) => Math.min(90, l + 5))}
                    aria-label="Plus 5 minutes"
                  >
                    <Plus size={13} />
                  </button>
                </div>
              </div>

              {quickPreview ? (
                <div className="rounded-xl bg-canvas border border-line px-3 py-2 text-xs text-mute tabular-nums">
                  {hmToLabel(quickPreview.bedTime)} → {hmToLabel(quickPreview.wakeTime)} ·{' '}
                  {fmtDuration(quickPreview.inBedMinutes)} au lit ·{' '}
                  <span className="text-ink font-medium">{fmtDuration(quickPreview.minutes)} de sommeil</span>{' '}
                  (−{quickPreview.latencyMin} min d'endormissement)
                </div>
              ) : (
                <p className="text-xs text-danger">
                  L'écart doit dépasser {quickLatency} min d'endormissement.
                </p>
              )}

              <button
                type="button"
                disabled={!quickPreview}
                onClick={() => quickPreview && actions.setSleep(night, quickPreview)}
                className="btn btn-primary btn-sm w-full"
              >
                Enregistrer la nuit
              </button>
            </>
          )}
        </div>
      </section>

      <SleepLogSheet
        open={sheetOpen}
        nightDate={night}
        today={today}
        loggedSleep={logged}
        suggested={sug}
        defaultLatency={settings.latencyMin}
        appleHealthSyncEnabled={settings.appleHealthSyncEnabled}
        onClose={() => setSheetOpen(false)}
        onSave={(s) => actions.setSleep(night, s)}
        onClear={() => actions.setSleep(night, null)}
      />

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
            setSimWake(next[0]);
            setEditPresets(false);
          }}
        >
          Enregistrer
        </button>
      </Sheet>
    </>
  );
}
