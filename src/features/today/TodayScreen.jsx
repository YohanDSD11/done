import { Fragment, useState } from 'react';
import { Check, Dumbbell, Moon, NotebookPen, Pencil, Sunrise, Sunset } from 'lucide-react';
import { useStore } from '../../state/StoreContext.jsx';
import { useNav } from '../../state/NavContext.jsx';
import ScreenHeader from '../../components/layout/ScreenHeader.jsx';
import DayNav from '../../components/ui/DayNav.jsx';
import { AddButton, EmptyState } from '../../components/ui/kit.jsx';
import { addDays, countdownLabel, diffDays, formatDayMonth, formatLong, formatYear } from '../../lib/dates.js';
import { fmtClock, fmtDuration, hmToLabel } from '../../lib/time.js';
import {
  SLEEP_GOAL_MIN,
  buildSleepFromDuration,
  effectiveBedPlan,
  sleepPlan,
  suggestedWakeForNight,
} from '../../lib/sleep.js';
import { dayFloor, floorHabits, habitNeutralReason, isHabitHidden, isReducedActive } from '../../lib/stats.js';
import HabitRow from './HabitRow.jsx';
import HabitSheet from './HabitSheet.jsx';
import SleepLogSheet, { nightRangeLabel } from '../sleep/SleepLogSheet.jsx';

const BLOCKS = [
  { id: 'morning', title: 'Matin', subtitle: 'Plancher non-négociable', icon: Sunrise },
  { id: 'evening', title: 'Soir', subtitle: 'Plancher non-négociable', icon: Sunset },
  { id: 'bonus', title: 'Bonus / Rythme', subtitle: 'Léger, sans obligation', icon: Dumbbell },
];

export default function TodayScreen() {
  const { state, actions } = useStore();
  const { date, setDate, today, setTab } = useNav();
  const [editing, setEditing] = useState(false);
  const [sheetHabit, setSheetHabit] = useState(null);
  const [sleepSheet, setSleepSheet] = useState(false);

  const { settings } = state;
  const log = state.logs[date];
  const done = new Set(log?.done ?? []);
  const skipped = new Set(log?.skipped ?? []);
  const activeFloor = floorHabits(state, date);
  const { done: nDone, total } = dayFloor(state, date);
  const reduced = isReducedActive(settings, date);
  const dayPlan = effectiveBedPlan(state, date);
  const sleepTarget = sleepPlan(dayPlan.wakeTime, dayPlan.cycles, dayPlan.latencyMin);
  const wakeSug = suggestedWakeForNight(state, date);

  const go = (delta) => setDate(delta === 0 ? today : addDays(date, delta));
  const saveHabit = (id, data, partnerId) => actions.saveHabitWithLink(id, data, partnerId);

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
  const loggedSleep = log?.sleep ?? null;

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
        <div className="flex items-center justify-between gap-3 mb-4">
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
            <span className="text-xs text-mute">
              {nDone === total ? 'Plancher validé' : 'Plancher du jour'}
            </span>
          )}
          {total > 0 && (
            <div className="flex items-center gap-2.5 text-sm text-mute ml-auto" aria-label="Taux de validation du jour">
              <div className="h-1 w-14 rounded-full bg-line overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${nDone === total ? 'bg-moss' : 'bg-amber'}`}
                  style={{ width: `${(nDone / total) * 100}%` }}
                />
              </div>
              <span className="tabular-nums">
                <span className="text-ink font-medium">{nDone}</span>/{total}
              </span>
            </div>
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

        {(state.habits.length > 0 || editing) &&
          BLOCKS.map(({ id, title, subtitle, icon: Icon }) => {
            const list = state.habits.filter((h) => h.block === id && (editing || !isHabitHidden(settings, h, date)));
            if (!editing && list.length === 0) return null;
            return (
              <section key={id}>
                <div className="flex items-center gap-2.5 mb-2.5 px-0.5">
                  <Icon size={16} className="text-amber" strokeWidth={1.8} />
                  <h2 className="font-medium">{title}</h2>
                  <span className="section-title ml-auto">{subtitle}</span>
                </div>
                <div className="space-y-2">
                  {list.map((h, i) => (
                    <Fragment key={h.id}>
                      <HabitRow
                        habit={h}
                        done={done.has(h.id)}
                        skipped={skipped.has(h.id)}
                        neutralReason={habitNeutralReason(h, activeFloor, done, skipped)}
                        onToggle={() => actions.toggleHabit(date, h.id)}
                        onToggleSkip={() => actions.toggleSkipHabit(date, h.id)}
                        editing={editing}
                        hidden={isHabitHidden(settings, h, date)}
                        extra={
                          h.screens
                            ? `Cible : au lit à ${fmtClock(sleepTarget.bed)} (réveil ${hmToLabel(dayPlan.wakeTime)})`
                            : null
                        }
                        onEdit={() => setSheetHabit(h)}
                        onUp={() => actions.moveHabit(h.id, -1)}
                        onDown={() => actions.moveHabit(h.id, 1)}
                        canUp={i > 0}
                        canDown={i < list.length - 1}
                      />
                    </Fragment>
                  ))}
                  {editing && <AddButton onClick={() => setSheetHabit({ block: id })}>Ajouter</AddButton>}
                </div>
              </section>
            );
          })}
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
              </span>
              <button className="text-xs text-mute hover:text-ink shrink-0" onClick={() => setSleepSheet(true)}>
                Modifier
              </button>
            </div>
          ) : (
            <div className="card p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2.5 text-xs text-mute">
                <span className="flex items-center gap-2">
                  <Moon size={14} className="text-amber" />
                  <span>{nightRangeLabel(date, today)}</span>
                </span>
                <span className="tabular-nums">Réveil {hmToLabel(wakeSug.wakeTime)}</span>
              </div>
              <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-2">
                <button
                  className="btn btn-sm whitespace-nowrap"
                  onClick={() =>
                    actions.setSleep(
                      date,
                      buildSleepFromDuration({
                        minutes: SLEEP_GOAL_MIN,
                        label: '7h30+',
                        wakeTime: wakeSug.wakeTime,
                        latencyMin: wakeSug.latencyMin,
                      }),
                    )
                  }
                >
                  7h30+ validé
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() =>
                    actions.setSleep(
                      date,
                      buildSleepFromDuration({
                        minutes: 360,
                        label: '6h',
                        wakeTime: wakeSug.wakeTime,
                        latencyMin: wakeSug.latencyMin,
                      }),
                    )
                  }
                >
                  6h
                </button>
                <button className="btn btn-sm text-mute" onClick={() => setSleepSheet(true)}>
                  Autre…
                </button>
              </div>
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
        suggestedPlan={wakeSug}
        wakePresets={settings.wakePresets}
        onClose={() => setSleepSheet(false)}
        onSave={(s) => actions.setSleep(date, s)}
        onClear={() => actions.setSleep(date, null)}
      />
    </>
  );
}
