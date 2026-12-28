import { CalendarCheck, LayoutGrid, Moon, NotebookPen, Settings, Target } from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'today', label: "Aujourd'hui", short: "Aujourd'hui", icon: CalendarCheck },
  { id: 'killlist', label: 'Kill-List 2027', short: 'Kill-List', icon: Target },
  { id: 'sleep', label: 'Sommeil', short: 'Sommeil', icon: Moon },
  { id: 'history', label: 'Historique', short: 'Historique', icon: LayoutGrid },
  { id: 'reviews', label: 'Bilans 2027', short: 'Bilans', icon: NotebookPen },
];

export const SETTINGS_ITEM = { id: 'settings', label: 'Réglages', short: 'Réglages', icon: Settings };
