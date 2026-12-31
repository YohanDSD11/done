import { createContext, useContext, useEffect, useState } from 'react';
import { todayKey } from '../lib/dates.js';

const NavContext = createContext(null);

export const TABS = ['today', 'todo', 'killlist', 'sleep', 'history', 'reviews', 'settings'];

/** Date du jour, rafraîchie quand l'app revient au premier plan (passage minuit). */
export function useToday() {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const refresh = () => setToday(todayKey());
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    const id = setInterval(refresh, 60000);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      clearInterval(id);
    };
  }, []);
  return today;
}

export function NavProvider({ children }) {
  const today = useToday();
  const [tab, setTab] = useState('today');
  const [date, setDate] = useState(todayKey);
  return (
    <NavContext.Provider value={{ tab, setTab, date, setDate, today }}>{children}</NavContext.Provider>
  );
}

export const useNav = () => useContext(NavContext);
