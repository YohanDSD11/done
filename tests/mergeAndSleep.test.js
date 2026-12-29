import { describe, expect, it } from 'vitest';
import { normalizeState } from '../src/storage/schema.js';
import {
  avgClockMinutes,
  buildSleepFromBedtime,
  buildSleepFromDuration,
  effectiveBedPlan,
  sleepDurationBetween,
  sleepPlan,
  suggestedWakeForNight,
} from '../src/lib/sleep.js';
import { createEmptyState } from '../src/storage/schema.js';
import { createActions } from '../src/state/actions.js';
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
    expect(merged.logs['2026-12-28'].sleep).toMatchObject({ minutes: 450, label: '7h30+' });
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

  it('calcule coucher et endormissement depuis réveil + durée et inversement', () => {
    const d = buildSleepFromDuration({ minutes: 450, label: '7h30+', wakeTime: '08:00', latencyMin: 15 });
    expect(d.onsetTime).toBe('00:30');
    expect(d.bedTime).toBe('00:15');

    const b = buildSleepFromBedtime({ bedTime: '23:30', wakeTime: '07:15', latencyMin: 15 });
    expect(b.onsetTime).toBe('23:45');
    expect(b.minutes).toBe(450);
  });

  it('isole les cibles par soir et pré-remplit le réveil de la nuit suivante', () => {
    let st = createEmptyState();
    const act = createActions((fn) => {
      st = structuredClone(st);
      fn(st);
    });
    act.setBedPlan('2026-12-29', { wakeTime: '08:00', cycles: 5, latencyMin: 15 });
    act.setBedPlan('2026-12-30', { wakeTime: '07:00', cycles: 6, latencyMin: 15 });

    const p29 = effectiveBedPlan(st, '2026-12-29');
    const p30 = effectiveBedPlan(st, '2026-12-30');
    const p28 = effectiveBedPlan(st, '2026-12-28');
    expect(p29.wakeTime).toBe('08:00');
    expect(p30.wakeTime).toBe('07:00');
    expect(p30.cycles).toBe(6);
    expect(p28.wakeTime).toBe('06:45'); // défaut inchangé

    expect(suggestedWakeForNight(st, '2026-12-30').wakeTime).toBe('08:00');
    expect(suggestedWakeForNight(st, '2026-12-31').wakeTime).toBe('07:00');
  });

  it('calcule correctement la moyenne circulaire autour de minuit', () => {
    expect(avgClockMinutes(['23:30', '00:30'])).toBe(0);
    expect(avgClockMinutes(['07:00', '08:00'])).toBe(7 * 60 + 30);
  });
});
