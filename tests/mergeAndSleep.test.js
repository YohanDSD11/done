import { describe, expect, it } from 'vitest';
import { createEmptyState, normalizeState } from '../src/storage/schema.js';
import {
  applyExternalSleepSync,
  avgClockMinutes,
  buildSleepFromBedtime,
  effectiveBedPlan,
  sleepDurationBetween,
  sleepMethodNote,
  sleepPlan,
  suggestedSleepInputs,
} from '../src/lib/sleep.js';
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
        { id: 'h2', block: 'bonus', label: 'Sport', sport: true, frequency: 'weekly', weeklyTarget: 3 },
        { id: 'h3', block: 'bonus', label: 'Soin max', frequency: 'weekly', weeklyTarget: 2, allowOverTarget: false },
      ],
      logs: {
        '2026-12-28': { done: ['h1'], sleep: { minutes: 450, label: '7h30+' } },
      },
      killlist: [{ id: 'c1', name: 'Finances', items: [{ id: 'k1', label: 'Épargne', done: false, tracker: { start: 0, target: 1000, current: 250, unit: '€' } }] }],
      reviews: [{ id: 'r1', date: '2027-03-28', title: 'Bilan T1', status: 'upcoming' }],
    };

    const s = normalizeState(legacy);
    expect(s.settings.trackTreatment).toBe(true);
    expect(s.settings.appleHealthSyncEnabled).toBe(false);
    expect(s.habits[0].frequency).toBe('daily');
    expect(s.habits[1].pauseable).toBe(true);
    expect(s.habits[1].allowOverTarget).toBe(true);
    expect(s.habits[2].allowOverTarget).toBe(false);
    expect(s.todos).toEqual([]);
    expect(s.logs['2026-12-28'].skipped).toEqual([]);
    expect(s.killlist[0].items[0].tracker.current).toBe(250);
    expect(s.reviews[0].snapshot).toBeNull();
  });
});

describe('mergeStates (résolution de conflits)', () => {
  it('fusionne les logs et les To-Do des deux appareils sans écraser les coches ni les notes', () => {
    const local = {
      app: 'done',
      updatedAt: '2026-12-28T10:00:00.000Z',
      habits: [{ id: 'h1', block: 'morning', label: 'Douche', tag: 'hygiene' }],
      logs: {
        '2026-12-27': { done: ['h1'], skipped: [], sleep: null },
        '2026-12-28': { done: ['h1'], skipped: [], sleep: { minutes: 450, label: '7h30+' } },
      },
      reviews: [{ id: 'r1', date: '2027-03-28', title: 'T1', highlights: 'Note PC', blockers: '', adjustment: '' }],
      todos: [
        { id: 'td1', text: 'Appeler garage', createdAt: '2026-12-28T09:00:00.000Z', completedAt: null },
        { id: 'td2', text: 'Payer assurance', createdAt: '2026-12-28T09:10:00.000Z', completedAt: '2026-12-28T09:30:00.000Z' },
      ],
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
      todos: [
        { id: 'td1', text: 'Appeler garage', createdAt: '2026-12-28T09:00:00.000Z', completedAt: null },
        { id: 'td3', text: 'Acheter ampoules', createdAt: '2026-12-28T10:30:00.000Z', completedAt: null },
      ],
    };

    const merged = mergeStates(local, remote);
    expect(merged.logs['2026-12-27'].done).toEqual(['h1']);
    expect(merged.logs['2026-12-28'].done).toEqual(['h1', 'h2']);
    expect(merged.logs['2026-12-28'].skipped).toEqual(['h3']);
    expect(merged.logs['2026-12-28'].sleep).toMatchObject({ minutes: 450, label: '7h30+' });
    expect(merged.logs['2026-12-29'].done).toEqual(['h1']);
    expect(merged.reviews[0].highlights).toBe('Note PC');
    expect(merged.reviews[0].blockers).toBe('Note iPhone');
    expect(merged.todos.map((t) => t.id).sort()).toEqual(['td1', 'td2', 'td3']);
    expect(merged.todos.find((t) => t.id === 'td2').completedAt).toBe('2026-12-28T09:30:00.000Z');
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

  it("déduit systématiquement la marge d'endormissement en saisie coucher → réveil", () => {
    const b = buildSleepFromBedtime({ bedTime: '23:30', wakeTime: '07:15', latencyMin: 15 });
    expect(b.inBedMinutes).toBe(465);
    expect(b.onsetTime).toBe('23:45');
    expect(b.minutes).toBe(450);
    expect(b.source).toBe('manual');

    // Écart trop court par rapport à la marge -> refusé
    expect(buildSleepFromBedtime({ bedTime: '07:00', wakeTime: '07:10', latencyMin: 15 })).toBeNull();
  });

  it('supporte la fusion Apple Santé sans double déduction et respecte manualOverride', () => {
    const synced = applyExternalSleepSync(null, { minutes: 440, bedTime: '23:40', wakeTime: '07:00' });
    expect(synced.minutes).toBe(440);
    expect(synced.latencyMin).toBe(0);
    expect(synced.source).toBe('apple_health');

    const manualFix = buildSleepFromBedtime({
      bedTime: '23:15',
      wakeTime: '07:00',
      latencyMin: 15,
      source: 'manual',
      manualOverride: true,
    });
    const afterSync = applyExternalSleepSync(manualFix, { minutes: 380, wakeTime: '07:00' });
    expect(afterSync.minutes).toBe(450);
    expect(afterSync.manualOverride).toBe(true);
    expect(sleepMethodNote([synced])).toContain('Apple Santé');
  });

  it('isole les cibles par soir et pré-remplit coucher/réveil de la nuit suivante', () => {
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

    expect(suggestedSleepInputs(st, '2026-12-30').wakeTime).toBe('08:00');
    expect(suggestedSleepInputs(st, '2026-12-31').wakeTime).toBe('07:00');
  });

  it('calcule correctement la moyenne circulaire autour de minuit', () => {
    expect(avgClockMinutes(['23:30', '00:30'])).toBe(0);
    expect(avgClockMinutes(['07:00', '08:00'])).toBe(7 * 60 + 30);
  });
});
