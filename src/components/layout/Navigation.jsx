import { useNav } from '../../state/NavContext.jsx';
import { NAV_ITEMS, SETTINGS_ITEM } from './navItems.js';

export function Brand({ className = '' }) {
  return (
    <div className={`text-xl font-semibold tracking-tight ${className}`}>
      Done<span className="text-amber">.</span>
    </div>
  );
}

export function BottomNav() {
  const { tab, setTab } = useNav();
  return (
    <nav
      aria-label="Navigation principale"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-canvas/90 backdrop-blur-xl border-t border-line pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      <ul className="grid grid-cols-6">
        {NAV_ITEMS.map(({ id, short, icon: Icon }) => {
          const active = tab === id;
          return (
            <li key={id} className="min-w-0">
              <button
                onClick={() => setTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full px-0.5 flex flex-col items-center justify-center gap-1 h-[58px] transition-colors duration-150 ${
                  active ? 'text-amber' : 'text-mute active:text-ink'
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2.1 : 1.7} />
                <span className="text-[9.5px] tracking-[-0.01em] leading-none font-medium truncate max-w-full">
                  {short}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Sidebar() {
  const { tab, setTab } = useNav();
  const Item = ({ id, label, icon: Icon }) => {
    const active = tab === id;
    return (
      <button
        onClick={() => setTab(id)}
        aria-current={active ? 'page' : undefined}
        className={`w-full flex items-center gap-3 px-3 h-10 rounded-lg text-sm transition-colors duration-150 ${
          active ? 'bg-raised text-ink' : 'text-mute hover:text-ink hover:bg-surface'
        }`}
      >
        <Icon size={18} strokeWidth={1.8} className={active ? 'text-amber' : ''} />
        {label}
      </button>
    );
  };
  return (
    <aside className="hidden md:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-line bg-canvas px-3 py-6">
      <Brand className="px-3 mb-8" />
      <nav className="flex flex-col gap-1" aria-label="Navigation principale">
        {NAV_ITEMS.map((i) => (
          <Item key={i.id} {...i} />
        ))}
      </nav>
      <div className="mt-auto">
        <Item {...SETTINGS_ITEM} />
      </div>
    </aside>
  );
}
