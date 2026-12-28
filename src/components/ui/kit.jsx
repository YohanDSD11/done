import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Plus } from 'lucide-react';
import { parseNumber } from '../../lib/utils.js';

export function ProgressBar({ value, className = '' }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      className={`h-1.5 w-full rounded-full bg-line overflow-hidden ${className}`}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full transition-all duration-500 ease-out ${pct >= 100 ? 'bg-moss' : 'bg-amber'}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function Segmented({ value, onChange, options, className = '' }) {
  return (
    <div className={`grid gap-1 p-1 rounded-xl bg-canvas border border-line ${className}`} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={`h-9 rounded-lg text-[13px] font-medium transition-colors duration-150 ${
            value === o.value ? 'bg-raised text-ink shadow-sm' : 'text-mute hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label, description }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-4 text-left py-1"
    >
      <span>
        <span className="block text-sm text-ink">{label}</span>
        {description && <span className="block text-xs text-mute mt-0.5">{description}</span>}
      </span>
      <span
        className={`relative shrink-0 h-6 w-11 rounded-full transition-colors duration-200 ${checked ? 'bg-moss' : 'bg-line'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-ink transition-transform duration-200 ${checked ? 'translate-x-5' : ''}`}
        />
      </span>
    </button>
  );
}

/** Boutons haut / bas / modifier affichés en mode édition. */
export function EditControls({ onUp, onDown, onEdit, canUp = true, canDown = true }) {
  return (
    <div className="flex items-center shrink-0">
      <button className="icon-btn" onClick={onUp} disabled={!canUp} aria-label="Monter">
        <ChevronUp size={18} />
      </button>
      <button className="icon-btn" onClick={onDown} disabled={!canDown} aria-label="Descendre">
        <ChevronDown size={18} />
      </button>
      <button className="icon-btn text-amber" onClick={onEdit} aria-label="Modifier">
        <Pencil size={16} />
      </button>
    </div>
  );
}

export function AddButton({ onClick, children }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-center gap-2 h-11 rounded-xl border border-dashed border-line text-sm text-mute hover:text-ink hover:border-mute/50 transition-colors duration-150"
    >
      <Plus size={16} />
      {children}
    </button>
  );
}

export function EmptyState({ title, text, children }) {
  return (
    <div className="card p-6 text-center">
      <p className="font-medium">{title}</p>
      {text && <p className="text-sm text-mute mt-1.5 leading-relaxed">{text}</p>}
      {children && <div className="mt-4 flex flex-col sm:flex-row gap-2 justify-center">{children}</div>}
    </div>
  );
}

/** Champ numérique avec clavier décimal iOS + bouton ± (le clavier iOS n'a pas de signe moins). */
export function NumberInput({ value, onChange, placeholder, autoFocus, onEnter, className = '' }) {
  const [text, setText] = useState(value === null || value === undefined ? '' : String(value).replace('.', ','));
  const set = (t) => {
    setText(t);
    onChange(parseNumber(t));
  };
  const toggleSign = () => set(text.startsWith('-') ? text.slice(1) : `-${text}`);
  return (
    <div className={`flex gap-1.5 ${className}`}>
      <input
        className="input tabular-nums"
        inputMode="decimal"
        value={text}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
      />
      <button type="button" className="btn px-3 w-11 shrink-0" onClick={toggleSign} aria-label="Changer le signe">
        ±
      </button>
    </div>
  );
}

/** Textarea qui s'agrandit avec son contenu. */
export function AutoTextarea({ value, onChange, placeholder, minRows = 3 }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="w-full resize-none rounded-xl bg-canvas border border-line px-3 py-2.5 text-ink leading-relaxed placeholder:text-mute/60 focus:outline-none focus:border-amber/60 transition-colors duration-150"
    />
  );
}
