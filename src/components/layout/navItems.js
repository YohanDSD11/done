import { CalendarCheck, LayoutGrid, ListTodo, Moon, NotebookPen, Settings, Target } from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'today', label: "Aujourd'hui", short: "Aujourd'hui", icon: CalendarCheck },
  { id: 'todo', label: 'To-Do', short: 'To-Do', icon: ListTodo },
  { id: 'killlist', label: 'Kill-List', short: 'Kill-List', icon: Target },
  { id: 'sleep', label: 'Sommeil', short: 'Sommeil', icon: Moon },
  { id: 'history', label: 'Historique', short: 'Historique', icon: LayoutGrid },
  { id: 'reviews', label: 'Bilans', short: 'Bilans', icon: NotebookPen },
];

export const SETTINGS_ITEM = { id: 'settings', label: 'Réglages', short: 'Réglages', icon: Settings };
