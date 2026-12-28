// Couleur d'une case : gris sombre -> vert profond (#2F5D4B) selon la valeur 0..1.
const mix = (v) => `color-mix(in srgb, #2F5D4B ${Math.round(v * 100)}%, #23262C)`;

export default function Heatmap({ days, today, firstKey, offset, selected, onSelect }) {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {Array.from({ length: offset }, (_, i) => (
        <span key={`pad-${i}`} />
      ))}
      {days.map(({ key, value, neutral }) => {
        const beforeStart = !firstKey || key < firstKey;
        const isToday = key === today;
        const isSel = key === selected;
        const day = Number(key.slice(8));
        const showNeutral = neutral && !beforeStart;
        return (
          <button
            key={key}
            onClick={() => onSelect(key)}
            aria-label={`${key} : ${
              showNeutral ? 'non prévu' : value === null ? 'sans donnée' : Math.round(value * 100) + ' %'
            }`}
            className={`relative aspect-square rounded-md text-[10px] tabular-nums flex items-center justify-center transition-all duration-150 ${
              isSel ? 'ring-2 ring-ink/80' : isToday ? 'ring-1 ring-amber' : ''
            } ${value !== null && value > 0.5 ? 'text-ink/80' : 'text-mute/60'}`}
            style={{
              background: value === null || beforeStart ? '#1A1C20' : mix(value),
              opacity: beforeStart ? 0.55 : 1,
              border: value === null || beforeStart ? '1px solid #292C33' : '1px solid transparent',
            }}
          >
            {day}
            {showNeutral && (
              <span className="absolute bottom-1 h-1 w-1 rounded-full bg-amber/70" aria-hidden="true" />
            )}
          </button>
        );
      })}
    </div>
  );
}
