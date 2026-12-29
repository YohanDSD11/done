import { useState } from 'react';
import { Check, ChevronDown, FileText, Pencil, RefreshCw } from 'lucide-react';
import { AutoTextarea } from '../../components/ui/kit.jsx';
import { countdownLabel, formatShort } from '../../lib/dates.js';
import { fmtDuration } from '../../lib/time.js';

const FIELDS = [
  {
    key: 'context',
    label: 'Contexte de la période (facultatif)',
    placeholder: 'Ex. vacances, examens, contretemps, semaine chargée…',
    minRows: 2,
  },
  { key: 'highlights', label: 'Faits marquants', placeholder: 'Ce qui s’est passé de notable…', minRows: 3 },
  { key: 'blockers', label: 'Points de blocage', placeholder: 'Ce qui a coincé…', minRows: 3 },
  { key: 'adjustment', label: 'Ajustement concret', placeholder: 'Une action précise pour la suite…', minRows: 3 },
];

export default function ReviewCard({ review, today, next, onEdit, onUpdate, onRefreshSnapshot, onPrepareAi }) {
  const [open, setOpen] = useState(next);
  const done = review.status === 'done';
  const snap = review.snapshot;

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
          {snap && (
            <div className="pt-3">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <p className="text-[11px] text-mute">
                  Repères au {snap.date ? formatShort(snap.date) : 'moment du bilan'}
                </p>
                {done && onRefreshSnapshot && (
                  <button
                    type="button"
                    onClick={onRefreshSnapshot}
                    className="inline-flex items-center gap-1 text-[11px] text-mute hover:text-ink"
                  >
                    <RefreshCw size={11} /> Actualiser
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                <div className="rounded-xl bg-canvas border border-line px-2 py-2">
                  <p className="text-[10.5px] text-mute">Plancher 30 j</p>
                  <p className="text-sm font-medium mt-0.5">{snap.floor30d ?? 0}/30</p>
                </div>
                <div className="rounded-xl bg-canvas border border-line px-2 py-2">
                  <p className="text-[10.5px] text-mute">Sommeil moy.</p>
                  <p className="text-sm font-medium mt-0.5">
                    {snap.sleepAvg14d ? fmtDuration(snap.sleepAvg14d) : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-canvas border border-line px-2 py-2">
                  <p className="text-[10.5px] text-mute">Kill-List</p>
                  <p className="text-sm font-medium mt-0.5">
                    {snap.killTotal ? `${snap.killDone ?? 0}/${snap.killTotal}` : '—'}
                  </p>
                </div>
              </div>
            </div>
          )}
          {FIELDS.map((f) => (
            <label key={f.key} className="block pt-3">
              <span className="label">{f.label}</span>
              <AutoTextarea
                value={review[f.key] ?? ''}
                placeholder={f.placeholder}
                minRows={f.minRows}
                onChange={(v) => onUpdate({ [f.key]: v })}
              />
            </label>
          ))}
          <div className="flex items-center justify-between gap-3 pt-1">
            <button className="inline-flex items-center gap-1.5 text-xs text-mute hover:text-ink" onClick={onEdit}>
              <Pencil size={13} /> Modifier la date / le titre
            </button>
            <button
              type="button"
              onClick={onPrepareAi}
              className="inline-flex items-center gap-1.5 text-xs text-amber hover:text-amber/80"
            >
              <FileText size={13} /> Préparer pour l'IA
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
