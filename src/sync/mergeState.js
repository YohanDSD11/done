import { normalizeState } from '../storage/schema.js';

const uniq = (a, b) => [...new Set([...(a ?? []), ...(b ?? [])])];

/**
 * Fusionne deux états divergents (ex. iPhone hors-ligne + PC) :
 * - logs : union par date des coches et états neutres, conservation des nuits de chaque côté ;
 * - structure (réglages, habitudes, kill-list, bilans) : prend le côté le plus récent,
 *   avec récupération des notes de bilans non vides de l'autre côté.
 */
export function mergeStates(local, remote) {
  const a = normalizeState(local);
  const b = normalizeState(remote);
  const remoteNewer = (b.updatedAt || '') > (a.updatedAt || '');
  const primary = remoteNewer ? b : a;
  const secondary = remoteNewer ? a : b;

  const dates = new Set([...Object.keys(a.logs), ...Object.keys(b.logs)]);
  const logs = {};
  for (const k of dates) {
    const la = a.logs[k];
    const lb = b.logs[k];
    if (!la) {
      logs[k] = structuredClone(lb);
      continue;
    }
    if (!lb) {
      logs[k] = structuredClone(la);
      continue;
    }
    const done = uniq(la.done, lb.done);
    const doneSet = new Set(done);
    const skipped = uniq(la.skipped, lb.skipped).filter((id) => !doneSet.has(id));
    const sleep = remoteNewer ? lb.sleep ?? la.sleep : la.sleep ?? lb.sleep;
    const bedPlan = remoteNewer ? lb.bedPlan ?? la.bedPlan : la.bedPlan ?? lb.bedPlan;
    logs[k] = { done, skipped, sleep, bedPlan };
  }

  const pickList = (p, s) => (p.length > 0 ? p : s);
  const secReviews = new Map(secondary.reviews.map((r) => [r.id, r]));
  const reviews = pickList(primary.reviews, secondary.reviews).map((r) => {
    const other = secReviews.get(r.id);
    if (!other) return r;
    return {
      ...r,
      status: r.status === 'done' || other.status === 'done' ? 'done' : 'upcoming',
      context: r.context || other.context,
      highlights: r.highlights || other.highlights,
      blockers: r.blockers || other.blockers,
      adjustment: r.adjustment || other.adjustment,
      snapshot: r.snapshot ?? other.snapshot,
    };
  });

  const secTodos = new Map(secondary.todos.map((t) => [t.id, t]));
  const seenTodos = new Set();
  const todos = [];
  for (const t of primary.todos) {
    seenTodos.add(t.id);
    const other = secTodos.get(t.id);
    if (!other) {
      todos.push(t);
      continue;
    }
    todos.push({
      ...t,
      completedAt: t.completedAt || other.completedAt,
    });
  }
  for (const t of secondary.todos) {
    if (!seenTodos.has(t.id)) todos.push(t);
  }

  return normalizeState({
    ...primary,
    updatedAt: new Date().toISOString(),
    habits: pickList(primary.habits, secondary.habits),
    killlist: pickList(primary.killlist, secondary.killlist),
    reviews,
    todos,
    logs,
  });
}
