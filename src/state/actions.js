import { weekDaysMon } from '../lib/dates.js';
import { moveInArray, uid } from '../lib/utils.js';
import { habitLinkGroup } from '../lib/stats.js';

/**
 * Toutes les mutations de données. `update(mutator)` fournit une copie profonde de l'état
 * que le mutator modifie librement.
 */
export function createActions(update) {
  const logOf = (s, date) => {
    const log = (s.logs[date] ??= { done: [], skipped: [], sleep: null, bedPlan: null });
    log.skipped ??= [];
    return log;
  };

  return {
    // ---- Réglages
    updateSettings: (patch) => update((s) => void Object.assign(s.settings, patch)),

    // ---- Habitudes (onglet Aujourd'hui)
    toggleHabit: (date, id) =>
      update((s) => {
        const log = logOf(s, date);
        const i = log.done.indexOf(id);
        if (i >= 0) {
          log.done.splice(i, 1);
        } else {
          const h = s.habits.find((x) => x.id === id);
          if ((h?.frequency || 'daily') === 'weekly' && h.allowOverTarget === false) {
            const weekCount = weekDaysMon(date).filter((k) => (s.logs[k]?.done ?? []).includes(id)).length;
            const target = Math.max(1, h.weeklyTarget || 3);
            if (weekCount >= target) return;
          }
          log.done.push(id);
          const si = log.skipped.indexOf(id);
          if (si >= 0) log.skipped.splice(si, 1);
          // Fige la cible de ce soir lorsqu'on valide l'habitude liée au coucher, si aucune cible n'était encore posée.
          if (h?.screens && !log.bedPlan) {
            log.bedPlan = {
              wakeTime: s.settings.wakeTime,
              cycles: s.settings.targetCycles,
              latencyMin: s.settings.latencyMin,
            };
          }
        }
      }),
    setBedPlan: (date, bedPlan) =>
      update((s) => {
        logOf(s, date).bedPlan = bedPlan;
      }),
    toggleSkipHabit: (date, id) =>
      update((s) => {
        const log = logOf(s, date);
        const i = log.skipped.indexOf(id);
        if (i >= 0) {
          log.skipped.splice(i, 1);
        } else {
          log.skipped.push(id);
          const di = log.done.indexOf(id);
          if (di >= 0) log.done.splice(di, 1);
        }
      }),
    setSleep: (date, sleep) =>
      update((s) => {
        logOf(s, date).sleep = sleep;
      }),
    addHabit: (habit) =>
      update(
        (s) =>
          void s.habits.push({
            id: uid('h'),
            hint: '',
            tag: null,
            linkGroup: '',
            pauseable: false,
            secondDose: false,
            screens: false,
            frequency: 'daily',
            weeklyTarget: 3,
            allowOverTarget: true,
            intervalDays: 2,
            repeatMode: 'fixed',
            anchorDate: '',
            ...habit,
          }),
      ),
    saveHabitWithLink: (id, data, partnerId) =>
      update((s) => {
        let h = id ? s.habits.find((x) => x.id === id) : null;
        if (h) {
          Object.assign(h, data);
        } else {
          h = {
            id: uid('h'),
            hint: '',
            tag: null,
            linkGroup: '',
            pauseable: false,
            secondDose: false,
            screens: false,
            frequency: 'daily',
            weeklyTarget: 3,
            allowOverTarget: true,
            intervalDays: 2,
            repeatMode: 'fixed',
            anchorDate: '',
            ...data,
          };
          s.habits.push(h);
        }
        if (partnerId === undefined) return;
        if (!partnerId) {
          const prev = habitLinkGroup(h);
          h.linkGroup = prev === 'shower' ? 'none' : '';
          return;
        }
        const partner = s.habits.find((x) => x.id === partnerId);
        if (!partner) return;
        const group = habitLinkGroup(partner) || habitLinkGroup(h) || uid('grp');
        h.linkGroup = group;
        partner.linkGroup = group;
      }),
    updateHabit: (id, patch) =>
      update((s) => {
        const h = s.habits.find((x) => x.id === id);
        if (h) Object.assign(h, patch);
      }),
    deleteHabit: (id) =>
      update((s) => {
        s.habits = s.habits.filter((h) => h.id !== id);
      }),
    moveHabit: (id, dir) =>
      update((s) => {
        const h = s.habits.find((x) => x.id === id);
        if (!h) return;
        const isWeekly = (x) => (x.frequency || 'daily') === 'weekly';
        // Voisin dans la même section (hebdomadaire, ou même bloc quotidien).
        const idx = s.habits.indexOf(h);
        let j = idx + dir;
        while (
          j >= 0 &&
          j < s.habits.length &&
          (isWeekly(h) ? !isWeekly(s.habits[j]) : isWeekly(s.habits[j]) || s.habits[j].block !== h.block)
        ) {
          j += dir;
        }
        if (j < 0 || j >= s.habits.length) return;
        [s.habits[idx], s.habits[j]] = [s.habits[j], s.habits[idx]];
      }),

    // ---- Kill-List
    addCategory: (name) => update((s) => void s.killlist.push({ id: uid('c'), name, items: [] })),
    renameCategory: (id, name) =>
      update((s) => {
        const c = s.killlist.find((x) => x.id === id);
        if (c) c.name = name;
      }),
    deleteCategory: (id) =>
      update((s) => {
        s.killlist = s.killlist.filter((c) => c.id !== id);
      }),
    moveCategory: (id, dir) =>
      update((s) =>
        moveInArray(
          s.killlist,
          s.killlist.findIndex((c) => c.id === id),
          dir,
        ),
      ),
    addItem: (catId, item) =>
      update((s) => {
        const c = s.killlist.find((x) => x.id === catId);
        if (c) c.items.push({ id: uid('k'), done: false, tracker: null, ...item });
      }),
    updateItem: (itemId, patch) =>
      update((s) => {
        for (const c of s.killlist) {
          const it = c.items.find((x) => x.id === itemId);
          if (it) return void Object.assign(it, patch);
        }
      }),
    deleteItem: (itemId) =>
      update((s) => {
        for (const c of s.killlist) c.items = c.items.filter((x) => x.id !== itemId);
      }),
    moveItem: (itemId, dir) =>
      update((s) => {
        for (const c of s.killlist) {
          const i = c.items.findIndex((x) => x.id === itemId);
          if (i >= 0) return moveInArray(c.items, i, dir);
        }
      }),
    toggleItem: (itemId) =>
      update((s) => {
        for (const c of s.killlist) {
          const it = c.items.find((x) => x.id === itemId);
          if (it) return void (it.done = !it.done);
        }
      }),
    setTrackerValue: (itemId, value) =>
      update((s) => {
        for (const c of s.killlist) {
          const it = c.items.find((x) => x.id === itemId);
          if (it?.tracker) {
            it.tracker.current = value;
            it.tracker.updatedAt = new Date().toISOString();
            return;
          }
        }
      }),

    // ---- Bilans
    addReview: (review) =>
      update((s) => {
        s.reviews.push({
          id: uid('r'),
          status: 'upcoming',
          subtitle: '',
          context: '',
          highlights: '',
          blockers: '',
          adjustment: '',
          snapshot: null,
          ...review,
        });
      }),
    updateReview: (id, patch) =>
      update((s) => {
        const r = s.reviews.find((x) => x.id === id);
        if (r) Object.assign(r, patch);
      }),
    deleteReview: (id) =>
      update((s) => {
        s.reviews = s.reviews.filter((r) => r.id !== id);
      }),

    // ---- To-Do (tâches intemporelles)
    addTodo: (todo) =>
      update((s) => {
        s.todos ??= [];
        s.todos.unshift({
          id: uid('td'),
          text: '',
          note: '',
          tag: '',
          deadline: '',
          priority: false,
          createdAt: new Date().toISOString(),
          completedAt: null,
          ...todo,
        });
      }),
    updateTodo: (id, patch) =>
      update((s) => {
        const t = (s.todos ?? []).find((x) => x.id === id);
        if (t) Object.assign(t, patch);
      }),
    completeTodo: (id) =>
      update((s) => {
        const t = (s.todos ?? []).find((x) => x.id === id);
        if (t && !t.completedAt) t.completedAt = new Date().toISOString();
      }),
    restoreTodo: (id) =>
      update((s) => {
        const t = (s.todos ?? []).find((x) => x.id === id);
        if (t) t.completedAt = null;
      }),
    deleteTodo: (id) =>
      update((s) => {
        s.todos = (s.todos ?? []).filter((t) => t.id !== id);
      }),
    clearArchivedTodos: () =>
      update((s) => {
        s.todos = (s.todos ?? []).filter((t) => !t.completedAt);
      }),
  };
}
