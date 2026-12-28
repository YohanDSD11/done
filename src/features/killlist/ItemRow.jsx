import { useState } from 'react';
import { Check } from 'lucide-react';
import { EditControls, NumberInput, ProgressBar } from '../../components/ui/kit.jsx';
import { fmtNum, fmtValue } from '../../lib/time.js';
import { trackerRatio } from '../../lib/stats.js';

function QuickValue({ item, onSave }) {
  const t = item.tracker;
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState(t.current);

  const commit = () => {
    if (val !== null && val !== undefined) onSave(val);
    setOpen(false);
  };

  if (open) {
    return (
      <div className="mt-2.5 flex items-center gap-2">
        <NumberInput value={t.current} onChange={setVal} autoFocus onEnter={commit} className="flex-1" />
        <button className="btn btn-primary w-14 px-0" onClick={commit}>
          OK
        </button>
        <button className="btn w-11 px-0 text-mute" onClick={() => setOpen(false)} aria-label="Annuler">
          ✕
        </button>
      </div>
    );
  }
  return (
    <button
      onClick={() => {
        setVal(t.current);
        setOpen(true);
      }}
      className="mt-1.5 -ml-2 px-2 py-1 rounded-lg text-xs text-mute tabular-nums hover:bg-raised active:bg-raised transition-colors duration-150"
      aria-label="Mettre à jour la valeur actuelle"
    >
      <span className="text-ink font-medium text-[13px]">{fmtValue(t.current, t.unit)}</span>
      <span> → {fmtValue(t.target, t.unit)}</span>
      <span className="text-amber ml-2">Mettre à jour</span>
    </button>
  );
}

export default function ItemRow({ item, editing, actions, onEdit, canUp, canDown }) {
  const t = item.tracker;
  const ratio = trackerRatio(t);
  return (
    <div className="flex items-start gap-3.5 px-4 py-3.5">
      <button
        onClick={() => actions.toggleItem(item.id)}
        disabled={editing}
        aria-pressed={item.done}
        aria-label={item.done ? 'Décocher' : 'Cocher'}
        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-all duration-200 ${
          item.done ? 'bg-moss border-moss text-ink' : 'border-mute/40 hover:border-mute'
        }`}
      >
        <Check size={15} strokeWidth={3} className={`transition-opacity duration-150 ${item.done ? 'opacity-100' : 'opacity-0'}`} />
      </button>
      <div className="min-w-0 flex-1">
        <button
          onClick={() => !editing && actions.toggleItem(item.id)}
          className={`block text-left text-[15px] leading-snug transition-colors duration-200 ${item.done ? 'text-mute' : 'text-ink'}`}
        >
          {item.label}
        </button>
        {t && (
          <div className="mt-2.5">
            <ProgressBar value={ratio} />
            {editing ? (
              <p className="mt-1.5 text-xs text-mute tabular-nums">
                {fmtNum(t.start)} → {fmtValue(t.target, t.unit)} · actuel {fmtValue(t.current, t.unit)}
              </p>
            ) : (
              <QuickValue item={item} onSave={(v) => actions.setTrackerValue(item.id, v)} />
            )}
          </div>
        )}
      </div>
      {editing && (
        <EditControls
          onEdit={onEdit}
          onUp={() => actions.moveItem(item.id, -1)}
          onDown={() => actions.moveItem(item.id, 1)}
          canUp={canUp}
          canDown={canDown}
        />
      )}
    </div>
  );
}
