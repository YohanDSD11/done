import { useState } from 'react';
import { Check, ChevronDown, Pencil } from 'lucide-react';
import { AutoTextarea } from '../../components/ui/kit.jsx';
import { countdownLabel, formatShort } from '../../lib/dates.js';

const FIELDS = [
  { key: 'highlights', label: 'Faits marquants', placeholder: 'Ce qui s’est passé de notable…' },
  { key: 'blockers', label: 'Points de blocage', placeholder: 'Ce qui a coincé…' },
  { key: 'adjustment', label: 'Ajustement concret', placeholder: 'Une action précise pour la suite…' },
];

export default function ReviewCard({ review, today, next, onEdit, onUpdate }) {
  const [open, setOpen] = useState(next);
  const done = review.status === 'done';

  return (
    <article className={`card overflow-hidden transition-colors duration-200 ${next && !done ? 'border-amber/40' : ''}`}>
      <div className="flex items-center gap-2 pr-2">
        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex-1 min-w-0 flex items-center gap-3 text-left px-4 py-3.5"
        >
          <ChevronDown
            size={18}
            className={`shrink-0 text-mute transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
          <span className="min-w-0">
            <span className="block text-xs text-mute tabular-nums">
              {review.date ? `${formatShort(review.date)} · ${countdownLabel(review.date, today)}` : 'Sans date'}
            </span>
            <span className="block font-medium leading-snug">
              {review.title}
              {review.subtitle && <span className="text-mute font-normal"> · {review.subtitle}</span>}
            </span>
          </span>
        </button>
        <button
          onClick={() => onUpdate({ status: done ? 'upcoming' : 'done' })}
          aria-pressed={done}
          className={`shrink-0 inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium border transition-colors duration-200 ${
            done ? 'bg-moss border-moss text-ink' : 'border-line text-mute hover:text-ink'
          }`}
        >
          {done && <Check size={13} strokeWidth={3} />}
          {done ? 'Fait' : 'À venir'}
        </button>
      </div>

      {open && (
        <div className="px-4 pb-4 pt-1 space-y-3.5 border-t border-line animate-fade">
          {FIELDS.map((f) => (
            <label key={f.key} className="block pt-3">
              <span className="label">{f.label}</span>
              <AutoTextarea
                value={review[f.key]}
                placeholder={f.placeholder}
                onChange={(v) => onUpdate({ [f.key]: v })}
              />
            </label>
          ))}
          <button className="inline-flex items-center gap-1.5 text-xs text-mute hover:text-ink" onClick={onEdit}>
            <Pencil size={13} /> Modifier la date / le titre
          </button>
        </div>
      )}
    </article>
  );
}
