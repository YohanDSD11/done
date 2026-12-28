import { Settings } from 'lucide-react';
import { useNav } from '../../state/NavContext.jsx';

/** En-tête d'écran : titre à gauche, actions à droite (+ engrenage Réglages sur mobile). */
export default function ScreenHeader({ title, subtitle, actions }) {
  const { setTab } = useNav();
  return (
    <header className="flex items-start justify-between gap-3 mb-5">
      <div className="min-w-0">
        <h1 className="text-[26px] leading-8 font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-mute mt-0.5">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-0.5 -mr-1.5 shrink-0">
        {actions}
        <button
          className="icon-btn md:hidden"
          onClick={() => setTab('settings')}
          aria-label="Réglages"
        >
          <Settings size={19} strokeWidth={1.8} />
        </button>
      </div>
    </header>
  );
}
