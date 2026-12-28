import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../src/storage/schema.js';
import { createActions } from '../src/state/actions.js';
import {
  bestStreak,
  countValidated,
  dayFloor,
  dayValue,
  floorHabits,
  habitNeutralReason,
  isNeutralDay,
  streak,
} from '../src/lib/stats.js';

function setupSample() {
  let state = createEmptyState();
  state.settings.trackTreatment = true;
  state.settings.dosesPerDay = 2;
  state.habits = [
    { id: 'tm', block: 'morning', label: 'Traitement', hint: '', tag: 'treatment', linkGroup: '', pauseable: false, secondDose: false, screens: false },
    { id: 'bm', block: 'morning', label: 'Brossage', hint: '', tag: 'hygiene', linkGroup: '', pauseable: false, secondDose: false, screens: false },
    { id: 'dm', block: 'morning', label: 'Douche', hint: '', tag: 'hygiene', linkGroup: '', pauseable: false, secondDose: false, screens: false },
    { id: 'ts', block: 'evening', label: 'Traitement', hint: '', tag: 'treatment', linkGroup: '', pauseable: false, secondDose: true, screens: false },
    { id: 'ds', block: 'evening', label: 'Douche', hint: '', tag: 'hygiene', linkGroup: '', pauseable: false, secondDose: false, screens: false },
    { id: 'ec', block: 'evening', label: 'Au lit', hint: '', tag: null, linkGroup: '', pauseable: false, secondDose: false, screens: true },
    { id: 'sp', block: 'bonus', label: 'Sport', hint: '', tag: null, linkGroup: '', pauseable: true, secondDose: false, screens: false },
  ];
  const actions = createActions((fn) => {
    state = structuredClone(state);
    fn(state);
  });
  return { get: () => state, actions };
}

describe('Douches liées & paires génériques', () => {
  it('compte la douche une seule fois par jour (global & hygiène)', () => {
    const { get, actions } = setupSample();
    expect(dayFloor(get(), '2026-12-28', 'global')).toEqual({ done: 0, total: 5, skipped: 0 });
    expect(dayFloor(get(), '2026-12-28', 'hygiene')).toEqual({ done: 0, total: 2, skipped: 0 });

    actions.toggleHabit('2026-12-28', 'dm');
    expect(
      habitNeutralReason(
        get().habits.find((h) => h.id === 'ds'),
        floorHabits(get(), '2026-12-28'),
        new Set(get().logs['2026-12-28'].done),
        new Set(),
      ),
    ).toBe('Déjà prise ce matin');
    expect(dayFloor(get(), '2026-12-28', 'global')).toEqual({ done: 1, total: 5, skipped: 0 });
    expect(dayFloor(get(), '2026-12-28', 'hygiene')).toEqual({ done: 1, total: 2, skipped: 0 });

    actions.toggleHabit('2026-12-28', 'dm');
    actions.toggleHabit('2026-12-28', 'ds');
    expect(
      habitNeutralReason(
        get().habits.find((h) => h.id === 'dm'),
        floorHabits(get(), '2026-12-28'),
        new Set(get().logs['2026-12-28'].done),
        new Set(),
      ),
    ).toBe('Déjà prise ce soir');
  });

  it('supporte une liaison générique via linkGroup', () => {
    const { get, actions } = setupSample();
    actions.saveHabitWithLink('bm', {}, 'ec');
    actions.toggleHabit('2026-12-28', 'bm');
    expect(
      habitNeutralReason(
        get().habits.find((h) => h.id === 'ec'),
        floorHabits(get(), '2026-12-28'),
        new Set(get().logs['2026-12-28'].done),
        new Set(),
      ),
    ).toBe('Déjà fait ce matin');
  });
});

describe('Traitement neutre "Non prévu" & séries', () => {
  it('exclut la prise non prévue du dénominateur et préserve la série', () => {
    const { get, actions } = setupSample();

    // 26 déc. : tout validé
    for (const id of ['tm', 'bm', 'dm', 'ts', 'ec']) actions.toggleHabit('2026-12-26', id);
    expect(dayValue(get(), '2026-12-26', 'treatment')).toBe(1);

    // 27 déc. : les 2 prises non prévues, reste validé -> Global 100%, Traitement neutre
    actions.toggleSkipHabit('2026-12-27', 'tm');
    actions.toggleSkipHabit('2026-12-27', 'ts');
    for (const id of ['bm', 'dm', 'ec']) actions.toggleHabit('2026-12-27', id);
    expect(dayFloor(get(), '2026-12-27', 'global')).toEqual({ done: 3, total: 3, skipped: 2 });
    expect(dayValue(get(), '2026-12-27', 'global')).toBe(1);
    expect(dayValue(get(), '2026-12-27', 'treatment')).toBeNull();
    expect(isNeutralDay(get(), '2026-12-27', 'treatment')).toBe(true);
    expect(streak(get(), '2026-12-27', 'treatment')).toBe(1);

    // 28 déc. : matin pris, soir pas prévu, reste validé -> Traitement 1/1 -> série = 2
    actions.toggleSkipHabit('2026-12-28', 'ts');
    for (const id of ['tm', 'bm', 'dm', 'ec']) actions.toggleHabit('2026-12-28', id);
    expect(dayFloor(get(), '2026-12-28', 'global')).toEqual({ done: 4, total: 4, skipped: 1 });
    expect(streak(get(), '2026-12-28', 'treatment')).toBe(2);
    expect(bestStreak(get(), '2026-12-28', 'treatment')).toBe(2);
    expect(countValidated(get(), '2026-12-28', 7, 'treatment')).toBe(2);
    expect(countValidated(get(), '2026-12-28', 7, 'global')).toBe(3);
  });
});
