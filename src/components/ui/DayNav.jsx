import { ChevronLeft, ChevronRight } from 'lucide-react';
import { relativeLabel } from '../../lib/dates.js';

/** Navigation Hier / Aujourd'hui / Demain. */
export default function DayNav({ date, today, onChange, prevLabel = 'Jour précédent', nextLabel = 'Jour suivant', labelOverride }) {
  const isToday = date === today;
  return (
    <div className="flex items-center justify-between gap-2">
      <button className="icon-btn h-10 w-10" onClick={() => onChange(-1)} aria-label={prevLabel}>
        <ChevronLeft size={20} />
      </button>
      <button
        onClick={() => onChange(0)}
        className={`min-h-9 py-1 px-3.5 rounded-full text-xs sm:text-[13px] whitespace-nowrap font-medium border transition-colors duration-150 ${
          isToday ? 'border-line text-mute cursor-default' : 'border-amber/50 text-amber hover:bg-amber/10'
        }`}
        aria-label="Revenir à aujourd'hui"
      >
        {labelOverride ?? relativeLabel(date, today)}
        {!isToday && <span className="text-mute font-normal"> · retour</span>}
      </button>
      <button className="icon-btn h-10 w-10" onClick={() => onChange(1)} aria-label={nextLabel}>
        <ChevronRight size={20} />
      </button>
    </div>
  );
}
