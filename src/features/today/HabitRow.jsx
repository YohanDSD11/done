import { Check, Minus } from 'lucide-react';
import { EditControls } from '../../components/ui/kit.jsx';

export default function HabitRow({
  habit,
  done,
  skipped,
  neutralReason,
  onToggle,
  onToggleSkip,
  editing,
  hidden,
  extra,
  onEdit,
  onUp,
  onDown,
  canUp,
  canDown,
}) {
  const isNeutral = !editing && (skipped || !!neutralReason);
  const highlight = habit.tag === 'treatment' && !done && !isNeutral && !editing;
  const canSkip = !editing && habit.tag === 'treatment' && (!done || skipped) && onToggleSkip;

  const skipLabel = habit.block === 'evening' || habit.secondDose ? 'Pas prévu ce soir' : 'Non prévu';

  const subtitle = isNeutral
    ? neutralReason || 'Hors total du jour'
    : [extra, habit.hint, hidden && 'masquée avec les réglages actuels'].filter(Boolean).join(' · ');

  const circle = (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-all duration-200 ${
        done
          ? 'bg-moss border-moss text-ink'
          : isNeutral
            ? 'border-line bg-raised/60 text-mute'
            : highlight
              ? 'border-amber/70'
              : 'border-mute/40'
      }`}
    >
      {isNeutral ? (
        <Minus size={14} strokeWidth={2.4} />
      ) : (
        <Check size={15} strokeWidth={3} className={`transition-opacity duration-150 ${done ? 'opacity-100' : 'opacity-0'}`} />
      )}
    </span>
  );

  const labelBlock = (
    <span className="min-w-0 flex-1 text-left">
      <span
        className={`block text-[15px] leading-snug transition-colors duration-200 ${
          done || isNeutral ? 'text-mute' : 'text-ink'
        }`}
      >
        {habit.label}
      </span>
      {subtitle && <span className="block text-xs text-mute mt-0.5 tabular-nums">{subtitle}</span>}
    </span>
  );

  const shell = `flex items-center gap-2 w-full px-4 min-h-[58px] rounded-xl border transition-colors duration-200 ${
    isNeutral
      ? 'border-line/70 bg-surface/60 opacity-65'
      : highlight
        ? 'border-amber/40 bg-amber/[0.04]'
        : 'border-line bg-surface'
  } ${hidden ? 'opacity-50' : ''}`;

  if (editing) {
    return (
      <div className={`${shell} py-2.5 gap-3.5`}>
        {circle}
        {labelBlock}
        <EditControls onEdit={onEdit} onUp={onUp} onDown={onDown} canUp={canUp} canDown={canDown} />
      </div>
    );
  }

  // État neutre automatique (ex. douche déjà prise matin/soir)
  if (isNeutral && !skipped) {
    return (
      <div className={`${shell} py-2.5 gap-3.5`} aria-disabled="true">
        {circle}
        {labelBlock}
      </div>
    );
  }

  if (canSkip) {
    return (
      <div className={shell}>
        <button
          onClick={skipped ? onToggleSkip : onToggle}
          className="flex flex-1 min-w-0 items-center gap-3.5 py-2.5 text-left"
          aria-pressed={skipped ? false : done}
        >
          {circle}
          {labelBlock}
        </button>
        <button
          type="button"
          onClick={onToggleSkip}
          aria-pressed={skipped}
          className={`shrink-0 whitespace-nowrap h-7 px-2.5 rounded-full border text-[11px] transition-colors duration-150 ${
            skipped
              ? 'border-amber/40 bg-raised text-ink hover:bg-raised/80'
              : 'border-line text-mute hover:text-ink hover:border-mute/50 active:bg-raised'
          }`}
        >
          {skipLabel}
        </button>
      </div>
    );
  }

  return (
    <button onClick={onToggle} className={`${shell} py-2.5 gap-3.5 active:bg-raised`} aria-pressed={done}>
      {circle}
      {labelBlock}
    </button>
  );
}
