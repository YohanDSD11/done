import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  Dumbbell,
  Moon,
  NotebookPen,
  Pencil,
  Repeat,
  Sunrise,
  Sunset,
} from 'lucide-react';
import { useStore } from '../../state/StoreContext.jsx';
import { useNav } from '../../state/NavContext.jsx';
import ScreenHeader from '../../components/layout/ScreenHeader.jsx';
import DayNav from '../../components/ui/DayNav.jsx';
import { AddButton, EmptyState } from '../../components/ui/kit.jsx';
import { addDays, countdownLabel, diffDays, formatDayMonth, formatLong, formatYear } from '../../lib/dates.js';
import { fmtClock, fmtDuration, hmToLabel } from '../../lib/time.js';
import {
  buildSleepFromBedtime,
  effectiveBedPlan,
  sleepPlan,
  suggestedSleepInputs,
} from '../../lib/sleep.js';
import {
  dayFloor,
  floorHabits,
  habitFrequency,
  habitNeutralReason,
  intervalStatus,
  isHabitDueOn,
  isHabitHidden,
  isReducedActive,
  weeklyProgress,
} from '../../lib/stats.js';
import HabitRow from './HabitRow.jsx';
import HabitSheet from './HabitSheet.jsx';
import WeeklyHabitCard from './WeeklyHabitCard.jsx';
import SleepLogSheet, { nightRangeLabel } from '../sleep/SleepLogSheet.jsx';

const FLOOR_BLOCKS = [
  { id: 'morning', title: 'Matin', subtitle: 'Plancher non-négociable', icon: Sunrise },
  { id: 'evening', title: 'Soir', subtitle: 'Plancher non-négociable', icon: Sunset },
];
const BONUS_BLOCK = { id: 'bonus', title: 'Bonus / Rythme', subtitle: 'Léger, sans obligation', icon: Dumbbell };

const PARTICLES = [
  { tx: '-18px', ty: '-14px', cls: 'bg-amber' },
  { tx: '2px', ty: '-19px', cls: 'bg-moss-soft' },
  { tx: '19px', ty: '-12px', cls: 'bg-ink' },
  { tx: '24px', ty: '4px', cls: 'bg-amber' },
  { tx: '16px', ty: '15px', cls: 'bg-moss-soft' },
  { tx: '-4px', ty: '18px', cls: 'bg-ink' },
  { tx: '-20px', ty: '12px', cls: 'bg-moss-soft' },
  { tx: '-24px', ty: '-2px', cls: 'bg-amber' },
];

function sleepSourceBadge(sleep, syncEnabled) {
  if (!sleep) return null;
  if (sleep.source === 'apple_health') return { label: 'Apple Santé', cls: 'text-moss-soft border-moss/40 bg-moss/15' };
  if (sleep.manualOverride) return { label: 'Modifié', cls: 'text-amber border-amber/40 bg-amber/10' };
  if (syncEnabled) return { label: 'Manuel', cls: 'text-mute border-line bg-canvas' };
  return null;
}

export default function TodayScreen() {
  const { state, actions } = useStore();
  const { date, setDate, today, setTab } = useNav();
  const [editing, setEditing] = useState(false);
  const [sheetHabit, setSheetHabit] = useState(null);
  const [sleepSheet, setSleepSheet] = useState(false);
  const [showOffSchedule, setShowOffSchedule] = useState(false);
  const [celebratingFloor, setCelebratingFloor] = useState(false);

  const { settings } = state;
  const log = state.logs[date];
  const done = new Set(log?.done ?? []);
  const skipped = new Set(log?.skipped ?? []);
  const activeFloor = floorHabits(state, date);
  const { done: nDone, total } = dayFloor(state, date);
  const reduced = isReducedActive(settings, date);
  const dayPlan = effectiveBedPlan(state, date);
  const sleepTarget = sleepPlan(dayPlan.wakeTime, dayPlan.cycles, dayPlan.latencyMin);
  const loggedSleep = log?.sleep ?? null;

  const sleepPrefill = useMemo(
    () => suggestedSleepInputs(state, date),
    [state.logs, state.settings.wakeTime, state.settings.targetCycles, state.settings.latencyMin, date],
  );
  const [quickBed, setQuickBed] = useState(sleepPrefill.bedTime);
  const [quickWake, setQuickWake] = useState(sleepPrefill.wakeTime);

  useEffect(() => {
    setQuickBed(sleepPrefill.bedTime);
    setQuickWake(sleepPrefill.wakeTime);
  }, [date, sleepPrefill.bedTime, sleepPrefill.wakeTime]);

  const floorPrevRef = useRef({ date, nDone, total });
  const floorArmedRef = useRef(null);
  const celebrateTimerRef = useRef(null);

  const stopFloorCelebration = () => {
    if (celebrateTimerRef.current) {
      clearTimeout(celebrateTimerRef.current);
      celebrateTimerRef.current = null;
    }
    setCelebratingFloor(false);
  };

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stopFloorCelebration();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (celebrateTimerRef.current) clearTimeout(celebrateTimerRef.current);
    };
  }, []);

  useEffect(() => {
    stopFloorCelebration();
    floorArmedRef.current = null;
    floorPrevRef.current = { date, nDone, total };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  useEffect(() => {
    const prev = floorPrevRef.current;
    const armed = floorArmedRef.current;
    floorArmedRef.current = null;
    floorPrevRef.current = { date, nDone, total };

    if (total <= 0 || nDone < total) {
      stopFloorCelebration();
      return;
    }

    const fromUserFloorCheck =
      armed &&
      armed.date === date &&
      prev.date === date &&
      prev.total > 0 &&
      prev.nDone < prev.total &&
      nDone > prev.nDone;

    if (!fromUserFloorCheck) return;

    stopFloorCelebration();
    setCelebratingFloor(true);
    navigator.vibrate?.(15);
    celebrateTimerRef.current = setTimeout(() => {
      celebrateTimerRef.current = null;
      setCelebratingFloor(false);
    }, 900);
  }, [date, nDone, total]);

  const handleToggleHabit = (h) => {
    const isFloorCheck =
      h.block !== 'bonus' &&
      habitFrequency(h) !== 'weekly' &&
      !done.has(h.id);
    floorArmedRef.current = isFloorCheck ? { date, prevDone: nDone, prevTotal: total } : null;
    actions.toggleHabit(date, h.id);
  };

  const showFloorGlow = celebratingFloor && total > 0 && nDone === total;

  const quickSleepPreview =
    quickBed && quickWake
      ? buildSleepFromBedtime({
          bedTime: quickBed,
          wakeTime: quickWake,
          latencyMin: settings.latencyMin,
          source: 'manual',
          manualOverride: !!settings.appleHealthSyncEnabled,
        })
      : null;

  const go = (delta) => setDate(delta === 0 ? today : addDays(date, delta));
  const saveHabit = (id, data, partnerId) => actions.saveHabitWithLink(id, data, partnerId);

  const weeklyHabits = state.habits.filter(
    (h) => habitFrequency(h) === 'weekly' && (editing || !isHabitHidden(settings, h, date)),
  );

  const offScheduleIntervals = editing
    ? []
    : state.habits
        .filter((h) => habitFrequency(h) === 'interval' && !isHabitHidden(settings, h, date) && !isHabitDueOn(state, h, date))
        .map((h) => ({ habit: h, status: intervalStatus(state, h, date) }));

  const dueReview =
    date === today
      ? [...state.reviews]
          .filter((r) => r.status === 'upcoming' && r.date)
          .sort((a, b) => a.date.localeCompare(b.date))
          .find((r) => {
            const d = diffDays(r.date, today);
            return d >= 0 && d <= 2;
          })
      : null;

  const renderBlock = ({ id, title, subtitle, icon: Icon }) => {
    const list = state.habits.filter((h) =>
      editing
        ? habitFrequency(h) !== 'weekly' && h.block === id
        : h.block === id && isHabitDueOn(state, h, date),
    );
    if (!editing && list.length === 0) return null;
    return (
      <section key={id}>
        <div className="flex items-center gap-2.5 mb-2.5 px-0.5">
          <Icon size={16} className="text-amber" strokeWidth={1.8} />
          <h2 className="font-medium">{title}</h2>
          <span className="section-title ml-auto">{subtitle}</span>
        </div>
        <div className="space-y-2">
          {list.map((h, i) => {
            const extras = [];
            if (h.screens) {
              extras.push(`Cible : au lit à ${fmtClock(sleepTarget.bed)} (réveil ${hmToLabel(dayPlan.wakeTime)})`);
            }
            if (habitFrequency(h) === 'interval') {
              extras.push(`Tous les ${h.intervalDays || 2} j`);
            }
            return (
              <Fragment key={h.id}>
                <HabitRow
                  habit={h}
                  done={done.has(h.id)}
                  skipped={skipped.has(h.id)}
                  neutralReason={habitNeutralReason(h, activeFloor, done, skipped)}
                  onToggle={() => handleToggleHabit(h)}
                  onToggleSkip={() => {
                    floorArmedRef.current = null;
                    actions.toggleSkipHabit(date, h.id);
                  }}
                  editing={editing}
                  hidden={isHabitHidden(settings, h, date)}
                  extra={extras.length ? extras.join(' · ') : null}
                  onEdit={() => setSheetHabit(h)}
                  onUp={() => actions.moveHabit(h.id, -1)}
                  onDown={() => actions.moveHabit(h.id, 1)}
                  canUp={i > 0}
                  canDown={i < list.length - 1}
                />
              </Fragment>
            );
          })}
          {editing && <AddButton onClick={() => setSheetHabit({ block: id })}>Ajouter</AddButton>}
        </div>
      </section>
    );
  };

  const badge = sleepSourceBadge(loggedSleep, settings.appleHealthSyncEnabled);

  return (
    <>
      <ScreenHeader
        title={formatLong(date)}
        subtitle={formatYear(date)}
        actions={
          <button
            className={`icon-btn ${editing ? 'text-amber bg-raised' : ''}`}
            onClick={() => setEditing((e) => !e)}
            aria-label={editing ? 'Terminer la modification' : 'Modifier les habitudes'}
          >
            {editing ? <Check size={19} /> : <Pencil size={18} />}
          </button>
        }
      />

      {(reduced || total > 0) && (
        <div className="mb-4">
          <div className="flex items-center justify-between gap-3">
            {reduced ? (
              <button
                onClick={() => setTab('settings')}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-amber/40 text-xs sm:text-[13px] whitespace-nowrap text-amber hover:bg-amber/10 transition-colors duration-150"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber" />
                Période allégée
                {settings.reducedPeriod.end && (
                  <span className="text-mute">· jusqu'au {formatDayMonth(settings.reducedPeriod.end)}</span>
                )}
              </button>
            ) : (
              <span className={`text-xs transition-colors duration-300 ${nDone === total ? 'text-moss-soft font-medium' : 'text-mute'}`}>
                {nDone === total ? 'Plancher validé.' : 'Plancher du jour'}
              </span>
            )}

            {total > 0 && (
              <div className="flex items-center gap-2.5 text-sm text-mute ml-auto" aria-label="Taux de validation du jour">
                <div
                  className={`relative h-1.5 w-16 rounded-full bg-line overflow-hidden transition-shadow duration-300 ${
                    showFloorGlow ? 'shadow-[0_0_12px_rgba(125,179,156,0.55)]' : ''
                  }`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${nDone === total ? 'bg-moss' : 'bg-amber'}`}
                    style={{ width: `${(nDone / total) * 100}%` }}
                  />
                  {showFloorGlow && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-0 bg-gradient-to-r from-amber/0 via-amber/80 to-moss-soft/80 animate-sweep"
                    />
                  )}
                </div>

                <span
                  className={`relative inline-flex items-center tabular-nums px-1.5 py-0.5 rounded-md transition-colors duration-300 ${
                    showFloorGlow ? 'bg-moss/25 ring-1 ring-moss-soft/45' : ''
                  }`}
                >
                  <span className={nDone === total ? 'text-moss-soft font-semibold' : 'text-ink font-medium'}>
                    {nDone}
                  </span>
                  <span>/{total}</span>

                  {showFloorGlow &&
                    PARTICLES.map((p, idx) => (
                      <span
                        key={idx}
                        aria-hidden="true"
                        style={{ '--tx': p.tx, '--ty': p.ty }}
                        className={`pointer-events-none absolute left-1/2 top-1/2 -ml-0.5 -mt-0.5 h-1.5 w-1.5 rounded-full opacity-0 animate-particle ${p.cls}`}
                      />
                    ))}
                </span>
              </div>
            )}
          </div>

          {reduced && nDone === total && total > 0 && (
            <p className="text-[11px] text-moss-soft mt-1.5 animate-fade">Plancher validé.</p>
          )}
        </div>
      )}

      <DayNav date={date} today={today} onChange={go} prevLabel="Jour précédent" nextLabel="Jour suivant" />

      {dueReview && (
        <button
          onClick={() => setTab('reviews')}
          className="mt-4 w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber/40 bg-amber/[0.06] text-left hover:bg-amber/10 transition-colors duration-150"
        >
          <span className="flex items-center gap-2.5 min-w-0 text-sm">
            <NotebookPen size={16} className="text-amber shrink-0" />
            <span className="truncate">
              Bilan {countdownLabel(dueReview.date, today)} : <span className="font-medium">{dueReview.title}</span>
            </span>
          </span>
          <span className="text-xs text-amber shrink-0">Ouvrir</span>
        </button>
      )}

      <div className="mt-5 space-y-7">
        {state.habits.length === 0 && !editing && (
          <EmptyState
            title="Aucune habitude pour l'instant"
            text="Ajoute tes habitudes du matin, du soir et du rythme, ou importe une sauvegarde depuis les Réglages."
          >
            <button className="btn btn-primary" onClick={() => setEditing(true)}>
              Ajouter des habitudes
            </button>
            <button className="btn" onClick={() => setTab('settings')}>
              Importer une sauvegarde
            </button>
          </EmptyState>
        )}

        {(state.habits.length > 0 || editing) && (
          <>
            {FLOOR_BLOCKS.map(renderBlock)}

            {(weeklyHabits.length > 0 || editing) && (
              <section>
                <div className="flex items-center gap-2.5 mb-2.5 px-0.5">
                  <Repeat size={16} className="text-amber" strokeWidth={1.8} />
                  <h2 className="font-medium">Objectifs de la semaine</h2>
                  <span className="section-title ml-auto">Lun → Dim</span>
                </div>
                <div className="space-y-2">
                  {weeklyHabits.map((h, i) => (
                    <WeeklyHabitCard
                      key={h.id}
                      habit={h}
                      date={date}
                      progress={weeklyProgress(state, h, date)}
                      doneToday={done.has(h.id)}
                      editing={editing}
                      hidden={isHabitHidden(settings, h, date)}
                      onToggle={() => actions.toggleHabit(date, h.id)}
                      onEdit={() => setSheetHabit(h)}
                      onUp={() => actions.moveHabit(h.id, -1)}
                      onDown={() => actions.moveHabit(h.id, 1)}
                      canUp={i > 0}
                      canDown={i < weeklyHabits.length - 1}
                    />
                  ))}
                  {editing && (
                    <AddButton
                      onClick={() =>
                        setSheetHabit({ block: 'bonus', frequency: 'weekly', weeklyTarget: 3, allowOverTarget: true })
                      }
                    >
                      Ajouter un objectif hebdo
                    </AddButton>
                  )}
                </div>
              </section>
            )}

            {renderBlock(BONUS_BLOCK)}
          </>
        )}

        {offScheduleIntervals.length > 0 && (
          <section className="card p-3.5">
            <button
              type="button"
              onClick={() => setShowOffSchedule((o) => !o)}
              aria-expanded={showOffSchedule}
              className="w-full flex items-center justify-between gap-2 text-left text-xs text-mute hover:text-ink transition-colors"
            >
              <span className="flex items-center gap-2">
                <CalendarClock size={14} className="text-mute" />
                <span>Hors planning aujourd'hui ({offScheduleIntervals.length})</span>
              </span>
              {showOffSchedule ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </button>

            {showOffSchedule && (
              <div className="mt-3 pt-2.5 border-t border-line space-y-2">
                {offScheduleIntervals.map(({ habit: h, status }) => {
                  const when =
                    status.daysUntil === 1
                      ? 'demain'
                      : status.daysUntil > 1
                        ? `dans ${status.daysUntil} j`
                        : formatDayMonth(status.nextDue);
                  return (
                    <div key={h.id} className="flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="text-ink/85 truncate">{h.label}</p>
                        <p className="text-[11px] text-mute tabular-nums">
                          Tous les {h.intervalDays || 2} j · prochaine : {when}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleHabit(h)}
                        className="btn btn-sm h-8 px-2.5 text-xs shrink-0"
                      >
                        Anticiper
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {!editing && state.habits.length > 0 && date <= today && (
        <section className="mt-6">
          {loggedSleep ? (
            <div className="card px-4 py-3 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5 text-sm min-w-0">
                <Moon size={16} className="text-moss-soft shrink-0" />
                <span className="truncate tabular-nums">
                  {date === today ? 'Nuit dernière' : 'Nuit enregistrée'} :{' '}
                  <span className="font-medium">{loggedSleep.label || fmtDuration(loggedSleep.minutes)}</span>
                  {loggedSleep.bedTime && loggedSleep.wakeTime && (
                    <span className="text-mute">
                      {' '}
                      ({hmToLabel(loggedSleep.bedTime)} → {hmToLabel(loggedSleep.wakeTime)})
                    </span>
                  )}
                </span>
                {badge && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${badge.cls}`}>
                    {badge.label}
                  </span>
                )}
              </span>
              <button className="text-xs text-mute hover:text-ink shrink-0" onClick={() => setSleepSheet(true)}>
                Modifier
              </button>
            </div>
          ) : (
            <div className="card p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-mute">
                <span className="flex items-center gap-2">
                  <Moon size={14} className="text-amber" />
                  <span>{nightRangeLabel(date, today)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSleepSheet(true)}
                  className="text-xs text-mute hover:text-ink"
                >
                  Marge {settings.latencyMin} min · Modifier
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-[11px] text-mute block mb-1">Heure de coucher</span>
                  <input
                    type="time"
                    value={quickBed}
                    onChange={(e) => e.target.value && setQuickBed(e.target.value)}
                    aria-label="Heure de coucher"
                    className="input h-10 text-sm tabular-nums text-center"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-mute block mb-1">Heure de réveil</span>
                  <input
                    type="time"
                    value={quickWake}
                    onChange={(e) => e.target.value && setQuickWake(e.target.value)}
                    aria-label="Heure de réveil"
                    className="input h-10 text-sm tabular-nums text-center"
                  />
                </label>
              </div>

              {quickSleepPreview ? (
                <p className="text-[11.5px] text-mute tabular-nums">
                  {hmToLabel(quickSleepPreview.bedTime)} → {hmToLabel(quickSleepPreview.wakeTime)} ·{' '}
                  {fmtDuration(quickSleepPreview.inBedMinutes)} au lit ·{' '}
                  <span className="text-ink font-medium">{fmtDuration(quickSleepPreview.minutes)} de sommeil</span>{' '}
                  (−{quickSleepPreview.latencyMin} min)
                </p>
              ) : (
                <p className="text-[11.5px] text-danger">
                  L'écart doit dépasser {settings.latencyMin} min d'endormissement.
                </p>
              )}

              <button
                type="button"
                disabled={!quickSleepPreview}
                onClick={() => quickSleepPreview && actions.setSleep(date, quickSleepPreview)}
                className="btn btn-primary btn-sm w-full"
              >
                Enregistrer la nuit
              </button>
            </div>
          )}
        </section>
      )}

      {nDone < total && date < today && (
        <p className="text-xs text-mute text-center mt-5">{nDone} sur {total} validées ce jour-là.</p>
      )}

      <HabitSheet
        habit={sheetHabit}
        habits={state.habits}
        trackTreatment={settings.trackTreatment}
        onClose={() => setSheetHabit(null)}
        onSave={saveHabit}
        onDelete={actions.deleteHabit}
      />

      <SleepLogSheet
        open={sleepSheet}
        nightDate={date}
        today={today}
        loggedSleep={loggedSleep}
        suggested={sleepPrefill}
        defaultLatency={settings.latencyMin}
        appleHealthSyncEnabled={settings.appleHealthSyncEnabled}
        onClose={() => setSleepSheet(false)}
        onSave={(s) => actions.setSleep(date, s)}
        onClear={() => actions.setSleep(date, null)}
      />
    </>
  );
}
