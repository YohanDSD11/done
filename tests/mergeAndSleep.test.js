import { describe, expect, it } from 'vitest';
import { normalizeState } from '../src/storage/schema.js';
import { sleepDurationBetween, sleepPlan } from '../src/lib/sleep.js';
import { mergeStates } from '../src/sync/mergeState.js';

describe('normalizeState (rétrocompatibilité)', () => {
  it('migre proprement un ancien export v1 sans skipped ni snapshots', () => {
    const legacy = {
      app: 'done',
      version: 1,
      settings: { dosesPerDay: 2 },
      habits: [
        { id: 'h1', block: 'morning', label: 'Traitement', tag: 'treatment' },
        { id: 'h2', block: 'bonus', label: 'Sport', sport: true },
      ],
      logs: {
        '2026-12-28': { done: ['h1'], sleep: { minutes: 450, label: '7h30+' } },
      },
      killlist: [{ id: 'c1', name: 'Finances', items: [{ id: 'k1', label: 'Épargne', done: false, tracker: { start: 0, target: 1000, current: 250, unit: '€' } }] }],
      reviews: [{ id: 'r1', date: '2027-03-28', title: 'Bilan T1', status: 'upcoming' }],
    };

    const s = normalizeState(legacy);
    expect(s.settings.trackTreatment).toBe(true);
    expect(s.habits[1].pauseable).toBe(true);
    expect(s.logs['2026-12-28'].skipped).toEqual([]);
    expect(s.killlist[0].items[0].tracker.current).toBe(250);
    expect(s.reviews[0].snapshot).toBeNull();
  });
});

describe('mergeStates (résolution de conflits)', () => {
  it('fusionne les logs des deux appareils sans écraser les coches ni les notes', () => {
    const local = {
      app: 'done',
      updatedAt: '2026-12-28T10:00:00.000Z',
      habits: [{ id: 'h1', block: 'morning', label: 'Douche', tag: 'hygiene' }],
      logs: {
        '2026-12-27': { done: ['h1'], skipped: [], sleep: null },
        '2026-12-28': { done: ['h1'], skipped: [], sleep: { minutes: 450, label: '7h30+' } },
      },
      reviews: [{ id: 'r1', date: '2027-03-28', title: 'T1', highlights: 'Note PC', blockers: '', adjustment: '' }],
    };
    const remote = {
      app: 'done',
      updatedAt: '2026-12-28T11:00:00.000Z',
      habits: [{ id: 'h1', block: 'morning', label: 'Douche', tag: 'hygiene' }],
      logs: {
        '2026-12-28': { done: ['h2'], skipped: ['h3'], sleep: null },
        '2026-12-29': { done: ['h1'], skipped: [], sleep: null },
      },
      reviews: [{ id: 'r1', date: '2027-03-28', title: 'T1', highlights: '', blockers: 'Note iPhone', adjustment: '' }],
    };

    const merged = mergeStates(local, remote);
    expect(merged.logs['2026-12-27'].done).toEqual(['h1']);
    expect(merged.logs['2026-12-28'].done).toEqual(['h1', 'h2']);
    expect(merged.logs['2026-12-28'].skipped).toEqual(['h3']);
    expect(merged.logs['2026-12-28'].sleep).toEqual({ minutes: 450, label: '7h30+' });
    expect(merged.logs['2026-12-29'].done).toEqual(['h1']);
    expect(merged.reviews[0].highlights).toBe('Note PC');
    expect(merged.reviews[0].blockers).toBe('Note iPhone');
  });
});

describe('sleep.js', () => {
  it('calcule correctement les cycles et les durées entre deux heures', () => {
    const plan = sleepPlan('06:45', 5, 15);
    expect(plan.dur).toBe(450);
    expect(plan.onset).toBe(23 * 60 + 15);
    expect(plan.bed).toBe(23 * 60);

    expect(sleepDurationBetween('23:30', '06:45')).toBe(435);
    expect(sleepDurationBetween('01:15', '07:30')).toBe(375);
  });
});
