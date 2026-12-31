import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../../state/StoreContext.jsx';
import { useNav } from '../../state/NavContext.jsx';
import ScreenHeader from '../../components/layout/ScreenHeader.jsx';
import { ProgressBar } from '../../components/ui/kit.jsx';
import {
  FILTERS,
  bestStreak,
  countValidated,
  dayFloor,
  dayValue,
  firstLogKey,
  habitFrequency,
  isNeutralDay,
  lastDays,
  sleepAverage,
  streak,
  weeklySummary,
} from '../../lib/stats.js';
import { addDays, formatDayMonth, formatLong, weekdayMon } from '../../lib/dates.js';
import { fmtClock, fmtDuration, hmToLabel } from '../../lib/time.js';
import { SLEEP_GOAL_MIN, avgClockMinutes, sleepMethodNote, suggestedSleepInputs } from '../../lib/sleep.js';
import SleepLogSheet from '../sleep/SleepLogSheet.jsx';
import Heatmap from './Heatmap.jsx';

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

function Stat({ label, value, sub, note }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-mute">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight">
        {value}
        {sub && <span className="text-sm font-normal text-mute"> {sub}</span>}
      </p>
      {note && <p className="text-[11px] text-mute mt-1 tabular-nums">{note}</p>}
    </div>
  );
}

function SleepBars({ state, keys, onEditNight }) {
  const max = 600;
  const [picked, setPicked] = useState(null);
  const avg = sleepAverage(state, keys);
  const sleeps = keys.map((k) => state.logs[k]?.sleep).filter(Boolean);
  const avgBed = avgClockMinutes(sleeps.map((s) => s.bedTime).filter(Boolean));
  const avgWake = avgClockMinutes(sleeps.map((s) => s.wakeTime).filter(Boolean));
  const methodNote = sleeps.length ? sleepMethodNote(sleeps) : '';
  const pickedSleep = picked ? state.logs[picked]?.sleep : null;

  return (
    <div className="card p-4">
      <div className="flex items-baseline justify-between gap-2 mb-1">
        <h3 className="font-medium">Sommeil · 14 dernières nuits</h3>
        <span className="text-xs text-mute tabular-nums">{avg ? `moy. ${fmtDuration(avg)}` : 'aucune nuit'}</span>
      </div>
      {sleeps.length > 0 ? (
        <div className="text-xs text-mute tabular-nums mb-3 space-y-0.5">
          <p>
            Coucher moy. : <span className="text-ink">{avgBed !== null ? fmtClock(avgBed) : '—'}</span> · Réveil moy. :{' '}
            <span className="text-ink">{avgWake !== null ? fmtClock(avgWake) : '—'}</span>
          </p>
          {methodNote && <p className="text-[11px] text-mute/80">{methodNote}</p>}
        </div>
      ) : (
        <div className="mb-2" />
      )}
      <div className="relative flex items-end gap-1 h-24">
        <div
          className="absolute inset-x-0 border-t border-dashed border-line pointer-events-none"
          style={{ bottom: `${(SLEEP_GOAL_MIN / max) * 100}%` }}
        />
        {keys.map((k) => {
          const s = state.logs[k]?.sleep;
          const active = picked === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setPicked(active ? null : k)}
              aria-label={`${k} : ${s ? fmtDuration(s.minutes) : 'non renseigné'}`}
              className="flex-1 h-full flex items-end focus:outline-none"
            >
              <div
                className={`w-full rounded-sm transition-all duration-300 ${
                  s ? (s.minutes >= SLEEP_GOAL_MIN ? 'bg-moss' : 'bg-amber/70') : 'bg-line/60'
                } ${active ? 'ring-1 ring-ink' : ''}`}
                style={{ height: s ? `${Math.min(100, (s.minutes / max) * 100)}%` : '6%' }}
              />
            </button>
          );
        })}
      </div>
      {picked ? (
        <div className="mt-3 pt-2.5 border-t border-line flex items-center justify-between gap-2 text-xs">
          <span className="text-mute tabular-nums truncate">
            <span className="text-ink font-medium">{formatDayMonth(picked)}</span> :{' '}
            {pickedSleep ? (
              <>
                {pickedSleep.label || fmtDuration(pickedSleep.minutes)}
                {pickedSleep.bedTime && pickedSleep.wakeTime
                  ? ` (${hmToLabel(pickedSleep.bedTime)} → ${hmToLabel(pickedSleep.wakeTime)})`
                  : ''}
              </>
            ) : (
              'non renseigné'
            )}
          </span>
          <button
            type="button"
            className="text-amber shrink-0"
            onClick={() => onEditNight(picked)}
          >
            {pickedSleep ? 'Modifier' : 'Compléter'}
          </button>
        </div>
      ) : (
        <p className="text-[11px] text-mute mt-2">Trait pointillé : 7h30 · touche une barre pour le détail</p>
      )}
    </div>
  );
}

export default function HistoryScreen() {
  const { state, actions } = useStore();
  const { today, setDate, setTab } = useNav();
  const { settings } = state;
  const [filter, setFilter] = useState('global');
  const [range, setRange] = useState(30);
  const [shift, setShift] = useState(0); // décalage en périodes vers le passé (0 = aujourd'hui)
  const [selected, setSelected] = useState(null);
  const [editNight, setEditNight] = useState(null);

  const filters = settings.trackTreatment ? FILTERS : FILTERS.filter((f) => f.id !== 'treatment');
  const activeFilter = filters.some((f) => f.id === filter) ? filter : 'global';

  const endKey = shift === 0 ? today : addDays(today, -shift * range);
  const keys = lastDays(endKey, range);
  const days = keys.map((key) => ({
    key,
    value: dayValue(state, key, activeFilter),
    neutral: isNeutralDay(state, key, activeFilter),
  }));
  const first = firstLogKey(state);
  const hasData = !!first;
  const hasAnyNeutral = days.some((d) => d.neutral && first && d.key >= first);

  const v7 = countValidated(state, today, 7, activeFilter);
  const v30 = countValidated(state, today, 30, activeFilter);
  const treatCur = streak(state, today, 'treatment');
  const treatBest = bestStreak(state, today, 'treatment');
  const globalCur = streak(state, today, 'global');
  const globalBest = bestStreak(state, today, 'global');
  const hygCur = streak(state, today, 'hygiene');
  const hygBest = bestStreak(state, today, 'hygiene');

  const cats = state.killlist;
  const kTotal = cats.reduce((n, c) => n + c.items.length, 0);
  const kDone = cats.reduce((n, c) => n + c.items.filter((i) => i.done).length, 0);
  const reviewsDone = state.reviews.filter((r) => r.status === 'done').length;

  const sel = selected && days.find((d) => d.key === selected);
  const selFloor = sel ? dayFloor(state, sel.key, activeFilter === 'sleep' ? 'global' : activeFilter) : null;
  const selLog = sel ? state.logs[sel.key] : null;
  const selSleep = selLog?.sleep ?? null;
  const selBonus = sel
    ? state.habits
        .filter((h) => (h.block === 'bonus' || habitFrequency(h) === 'weekly') && (selLog?.done ?? []).includes(h.id))
        .map((h) => h.label)
    : [];
  const weeklyHabits = state.habits.filter((h) => habitFrequency(h) === 'weekly');

  return (
    <>
      <ScreenHeader title="Historique" subtitle="Vue factuelle, sans jugement" />

      <div className="mb-4 flex items-center gap-1.5 sm:gap-2" role="tablist" aria-label="Filtre">
        {filters.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={activeFilter === f.id}
            onClick={() => setFilter(f.id)}
            className={`h-9 px-2.5 sm:px-3.5 rounded-full text-[12.5px] sm:text-[13px] whitespace-nowrap border transition-colors duration-150 ${
              activeFilter === f.id ? 'bg-raised border-amber/50 text-ink' : 'border-line text-mute hover:text-ink'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <section className="card p-4">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-1 min-w-0">
            <button
              className="icon-btn h-8 w-8"
              onClick={() => setShift((s) => s + 1)}
              aria-label="Période précédente"
            >
              <ChevronLeft size={17} />
            </button>
            <h2 className="font-medium text-sm sm:text-base truncate">
              {shift === 0
                ? `${range} derniers jours`
                : `${formatDayMonth(keys[0])} – ${formatDayMonth(keys[keys.length - 1])}`}
            </h2>
            <button
              className="icon-btn h-8 w-8"
              onClick={() => setShift((s) => Math.max(0, s - 1))}
              disabled={shift === 0}
              aria-label="Période suivante"
            >
              <ChevronRight size={17} />
            </button>
          </div>
          <div className="flex items-center gap-1 text-xs shrink-0">
            {shift > 0 && (
              <button
                onClick={() => setShift(0)}
                className="px-2 h-7 rounded-full border border-amber/40 text-amber mr-1"
              >
                Aujourd'hui
              </button>
            )}
            {[30, 90].map((r) => (
              <button
                key={r}
                onClick={() => {
                  setRange(r);
                  setShift(0);
                }}
                className={`px-2.5 h-7 rounded-full transition-colors duration-150 ${range === r ? 'bg-raised text-ink' : 'text-mute'}`}
              >
                {r} j
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 mb-1.5">
          {WEEKDAYS.map((d, i) => (
            <span key={i} className="text-center text-[10px] text-mute">
              {d}
            </span>
          ))}
        </div>
        <Heatmap
          days={days}
          today={today}
          firstKey={first}
          offset={weekdayMon(keys[0])}
          selected={selected}
          onSelect={(k) => setSelected(k === selected ? null : k)}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 mt-3.5 text-[11px] text-mute">
          <span>
            {hasData ? 'Touche un jour pour le détail' : 'Les jours se colorent dès que tu coches une habitude'}
            {hasAnyNeutral && ' · point ambre = non prévu'}
          </span>
          <span className="flex items-center gap-1.5 ml-auto">
            moins
            {[0, 0.34, 0.67, 1].map((v) => (
              <span key={v} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: `color-mix(in srgb, #2F5D4B ${v * 100}%, #23262C)` }} />
            ))}
            plus
          </span>
        </div>

        {sel && (
          <div className="mt-3.5 pt-3.5 border-t border-line flex items-center justify-between gap-3">
            <div className="text-sm min-w-0">
              <p className="font-medium">{formatLong(sel.key)}</p>
              <p className="text-xs text-mute tabular-nums mt-0.5">
                {selFloor.total > 0
                  ? `${selFloor.done}/${selFloor.total} validées`
                  : selFloor.skipped > 0
                    ? 'Non prévu ce jour'
                    : 'Aucune habitude'}
                {selSleep
                  ? ` · nuit ${selSleep.label || fmtDuration(selSleep.minutes)}${
                      selSleep.bedTime && selSleep.wakeTime
                        ? ` (${hmToLabel(selSleep.bedTime)} → ${hmToLabel(selSleep.wakeTime)})`
                        : ''
                    }`
                  : ''}
              </p>
              {selBonus.length > 0 && (
                <p className="text-xs text-moss-soft mt-0.5 truncate">Bonus : {selBonus.join(', ')}</p>
              )}
            </div>
            <button
              className="btn btn-sm shrink-0"
              onClick={() => {
                setDate(sel.key);
                setTab('today');
              }}
            >
              Ouvrir ce jour
            </button>
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 mt-4">
        <Stat label="Jours validés · 7 j" value={v7} sub="/ 7" />
        <Stat label="Jours validés · 30 j" value={v30} sub="/ 30" />
        {settings.trackTreatment ? (
          <Stat
            label="Série traitement"
            value={treatCur}
            sub="j"
            note={treatBest > 0 ? `Record : ${treatBest} j` : null}
          />
        ) : (
          <Stat
            label="Série globale"
            value={globalCur}
            sub="j"
            note={globalBest > 0 ? `Record : ${globalBest} j` : null}
          />
        )}
        <Stat
          label="Série hygiène"
          value={hygCur}
          sub="j"
          note={hygBest > 0 ? `Record : ${hygBest} j` : null}
        />
      </div>
      <p className="text-xs text-mute mt-2 px-1">
        « Validé » = 100 % du filtre « {activeFilter === 'sleep' ? 'Sommeil 7h30+' : filters.find((f) => f.id === activeFilter).label} » ce jour-là. Les séries comptent des jours consécutifs.
      </p>

      <div className="mt-6 space-y-4">
        <SleepBars state={state} keys={lastDays(today, 14)} onEditNight={setEditNight} />

        {weeklyHabits.length > 0 && (
          <div className="card p-4">
            <h3 className="font-medium mb-3">Objectifs hebdomadaires</h3>
            <div className="space-y-3">
              {weeklyHabits.map((h) => {
                const ws = weeklySummary(state, h, first || today, today, today);
                const { count, target, allowOverTarget, validated } = ws.current;
                const modeLabel = allowOverTarget ? `min. ${target}` : `max. ${target}`;
                const histSuffix = allowOverTarget ? 'sem. validées' : 'sem. max. respecté';
                return (
                  <div key={h.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate text-ink">
                        {h.label} <span className="text-[11px] text-mute">({modeLabel})</span>
                      </span>
                      <span className="text-xs text-mute tabular-nums shrink-0">
                        <span className={validated ? 'text-moss-soft font-medium' : 'text-ink'}>
                          {count}/{target}
                        </span>{' '}
                        {!allowOverTarget && count === target ? '· max. respecté' : 'cette sem.'}
                        {ws.totalWeeks > 0 && ` · ${ws.validatedWeeks}/${ws.totalWeeks} ${histSuffix}`}
                      </span>
                    </div>
                    <ProgressBar value={count / target} className="h-1" />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="card p-4">
          <h3 className="font-medium mb-3">Kill-List</h3>
          {kTotal === 0 ? (
            <p className="text-sm text-mute">Aucune case pour l'instant.</p>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <ProgressBar value={kDone / kTotal} />
                <span className="text-sm tabular-nums shrink-0">
                  {kDone} <span className="text-mute">/ {kTotal}</span>
                </span>
              </div>
              <ul className="mt-4 space-y-2.5">
                {cats.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 text-sm">
                    <span className="flex-1 min-w-0 truncate text-mute">{c.name}</span>
                    <div className="w-20 shrink-0">
                      <ProgressBar value={c.items.length ? c.items.filter((i) => i.done).length / c.items.length : 0} />
                    </div>
                    <span className="w-9 text-right tabular-nums text-xs text-mute">
                      {c.items.filter((i) => i.done).length}/{c.items.length}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="card p-4 flex items-center justify-between">
          <h3 className="font-medium">Bilans</h3>
          <span className="text-sm tabular-nums text-mute">
            {state.reviews.length ? `${reviewsDone} faits sur ${state.reviews.length}` : 'Aucun bilan'}
          </span>
        </div>
      </div>

      <SleepLogSheet
        open={!!editNight}
        nightDate={editNight ?? today}
        today={today}
        loggedSleep={editNight ? state.logs[editNight]?.sleep ?? null : null}
        suggested={editNight ? suggestedSleepInputs(state, editNight) : null}
        defaultLatency={settings.latencyMin}
        appleHealthSyncEnabled={settings.appleHealthSyncEnabled}
        onClose={() => setEditNight(null)}
        onSave={(s) => editNight && actions.setSleep(editNight, s)}
        onClear={() => editNight && actions.setSleep(editNight, null)}
      />
    </>
  );
}
