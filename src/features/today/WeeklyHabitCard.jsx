import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { EditControls, ProgressBar } from '../../components/ui/kit.jsx';

const WEEK_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export default function WeeklyHabitCard({
  habit,
  date,
  progress,
  doneToday,
  editing,
  hidden,
  onToggle,
  onEdit,
  onUp,
  onDown,
  canUp,
  canDown,
}) {
  const { days, checks, count, target, validated } = progress;
  const [glow, setGlow] = useState(false);
  const prevRef = useRef({ id: habit.id, date, count });

  useEffect(() => {
    const prev = prevRef.current;
    const sameContext = prev.id === habit.id && prev.date === date;
    const crossedQuota = sameContext && prev.count < target && count >= target;
    prevRef.current = { id: habit.id, date, count };

    if (!crossedQuota) return;
    setGlow(true);
    navigator.vibrate?.(10);
    const t = setTimeout(() => setGlow(false), 900);
    return () => clearTimeout(t);
  }, [habit.id, date, count, target]);

  return (
    <div
      className={`card px-4 py-3.5 transition-all duration-150 ${
        validated ? 'border-moss/40' : ''
      } ${glow ? 'animate-glow-card' : ''} ${editing && hidden ? 'opacity-50' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={editing ? undefined : onToggle}
          disabled={editing}
          className="flex items-start gap-3 min-w-0 flex-1 text-left"
          aria-pressed={doneToday}
        >
          <span
            className={`mt-0.5 h-6 w-6 rounded-full border shrink-0 flex items-center justify-center transition-colors duration-150 ${
              doneToday
                ? 'bg-moss border-moss text-ink'
                : 'border-mute/50 hover:border-ink text-transparent'
            }`}
          >
            <Check size={14} strokeWidth={2.5} />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 flex-wrap">
              <span className="text-[15px] font-medium text-ink">{habit.label}</span>
              {validated && (
                <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-moss/25 text-moss-soft font-medium">
                  Validé
                </span>
              )}
              {editing && hidden && <span className="text-[11px] text-amber">en pause</span>}
            </span>
            {habit.hint && <span className="block text-xs text-mute mt-0.5">{habit.hint}</span>}
          </span>
        </button>

        {editing ? (
          <EditControls onUp={onUp} onDown={onDown} onEdit={onEdit} canUp={canUp} canDown={canDown} />
        ) : (
          <span className="text-sm tabular-nums shrink-0 text-mute pt-0.5">
            <span className={validated ? 'text-moss-soft font-semibold' : 'text-ink font-medium'}>
              {count}
            </span>
            /{target}
          </span>
        )}
      </div>

      <div className="mt-3 pl-9 space-y-2.5">
        <ProgressBar value={count / target} className="h-1" />
        <div className="grid grid-cols-7 gap-1" aria-label="Jours validés cette semaine">
          {days.map((d, idx) => {
            const checked = checks[idx];
            const isSelected = d === date;
            return (
              <div key={d} className="flex flex-col items-center gap-1">
                <span
                  className={`h-2 w-2 rounded-full transition-colors ${
                    checked
                      ? 'bg-moss-soft'
                      : isSelected
                        ? 'border border-amber/70 bg-transparent'
                        : 'bg-line'
                  }`}
                />
                <span
                  className={`text-[10px] leading-none tabular-nums ${
                    isSelected ? 'text-amber font-medium' : checked ? 'text-ink' : 'text-mute'
                  }`}
                >
                  {WEEK_LETTERS[idx]}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
