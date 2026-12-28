import { Check } from 'lucide-react';
import { EditControls } from '../../components/ui/kit.jsx';

export default function HabitRow({
  habit,
  done,
  onToggle,
  editing,
  hidden,
  extra,
  onEdit,
  onUp,
  onDown,
  canUp,
  canDown,
}) {
  const highlight = habit.tag === 'treatment' && !done && !editing;

  const body = (
    <>
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-all duration-200 ${
          done ? 'bg-moss border-moss text-ink' : highlight ? 'border-amber/70' : 'border-mute/40'
        }`}
      >
        <Check size={15} strokeWidth={3} className={`transition-opacity duration-150 ${done ? 'opacity-100' : 'opacity-0'}`} />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className={`block text-[15px] leading-snug transition-colors duration-200 ${done ? 'text-mute' : 'text-ink'}`}>
          {habit.label}
        </span>
        {(habit.hint || extra || hidden) && (
          <span className="block text-xs text-mute mt-0.5 tabular-nums">
            {[extra, habit.hint, hidden && 'masquée avec les réglages actuels'].filter(Boolean).join(' · ')}
          </span>
        )}
      </span>
    </>
  );

  const shell = `flex items-center gap-3.5 w-full px-4 min-h-[58px] py-2.5 rounded-xl border transition-colors duration-200 ${
    highlight ? 'border-amber/40 bg-amber/[0.04]' : 'border-line bg-surface'
  } ${hidden ? 'opacity-50' : ''}`;

  if (editing) {
    return (
      <div className={shell}>
        {body}
        <EditControls onEdit={onEdit} onUp={onUp} onDown={onDown} canUp={canUp} canDown={canDown} />
      </div>
    );
  }
  return (
    <button onClick={onToggle} className={`${shell} active:bg-raised`} aria-pressed={done}>
      {body}
    </button>
  );
}
