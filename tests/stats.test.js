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
  intervalStatus,
  isHabitDueOn,
  isNeutralDay,
  streak,
  weeklyProgress,
  weeklySummary,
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

describe('Fréquence hebdomadaire (lundi → dimanche)', () => {
  it('évalue le quota sur la semaine sans impacter le score quotidien', () => {
    const { get, actions } = setupSample();
    actions.addHabit({
      id: 'wsp',
      block: 'bonus',
      label: 'Sport hebdo',
      frequency: 'weekly',
      weeklyTarget: 3,
      pauseable: true,
    });

    // La tâche hebdo ne doit pas entrer dans le dénominateur quotidien
    expect(dayFloor(get(), '2026-12-21', 'global').total).toBe(5);

    // 0 fois lun/mar/mer + fait jeu 24, sam 26, dim 27 = 3/3 validé
    actions.toggleHabit('2026-12-24', 'wsp');
    actions.toggleHabit('2026-12-26', 'wsp');
    let wp = weeklyProgress(get(), get().habits.find((h) => h.id === 'wsp'), '2026-12-26');
    expect(wp.count).toBe(2);
    expect(wp.validated).toBe(false);

    actions.toggleHabit('2026-12-27', 'wsp');
    wp = weeklyProgress(get(), get().habits.find((h) => h.id === 'wsp'), '2026-12-27');
    expect(wp.count).toBe(3);
    expect(wp.validated).toBe(true);

    // Dépassement autorisé (min. 3) : 4/3 reste valide
    actions.toggleHabit('2026-12-22', 'wsp');
    wp = weeklyProgress(get(), get().habits.find((h) => h.id === 'wsp'), '2026-12-22');
    expect(wp.count).toBe(4);
    expect(wp.validated).toBe(true);

    const sum = weeklySummary(
      get(),
      get().habits.find((h) => h.id === 'wsp'),
      '2026-12-21',
      '2026-12-27',
      '2026-12-28',
    );
    expect(sum.validatedWeeks).toBe(1);
    expect(sum.totalWeeks).toBe(1);
  });

  it('applique un plafond strict quand allowOverTarget est false tout en laissant décocher', () => {
    const { get, actions } = setupSample();
    actions.addHabit({
      id: 'wcap',
      block: 'bonus',
      label: 'Soin cuir chevelu',
      frequency: 'weekly',
      weeklyTarget: 2,
      allowOverTarget: false,
    });
    const hab = () => get().habits.find((h) => h.id === 'wcap');

    actions.toggleHabit('2026-12-21', 'wcap'); // lun 1/2
    actions.toggleHabit('2026-12-24', 'wcap'); // jeu 2/2 -> plafond atteint
    let wp = weeklyProgress(get(), hab(), '2026-12-24');
    expect(wp.count).toBe(2);
    expect(wp.capped).toBe(true);
    expect(wp.validated).toBe(true);

    // Tentative d'ajout un 3e jour : bloquée
    actions.toggleHabit('2026-12-26', 'wcap');
    expect(get().logs['2026-12-26']?.done ?? []).not.toContain('wcap');
    expect(weeklyProgress(get(), hab(), '2026-12-26').count).toBe(2);

    // Décocher jeudi (déjà coché) reste possible
    actions.toggleHabit('2026-12-24', 'wcap');
    wp = weeklyProgress(get(), hab(), '2026-12-24');
    expect(wp.count).toBe(1);
    expect(wp.capped).toBe(false);
    expect(wp.validated).toBe(false);

    // Puis recocher samedi -> 2/2 validé
    actions.toggleHabit('2026-12-26', 'wcap');
    wp = weeklyProgress(get(), hab(), '2026-12-26');
    expect(wp.count).toBe(2);
    expect(wp.capped).toBe(true);
    expect(wp.validated).toBe(true);
  });
});

describe('Fréquence tous les N jours', () => {
  it('gère calendrier fixe et calcul après réalisation sans pénaliser les jours intermédiaires', () => {
    const { get, actions } = setupSample();
    actions.addHabit({
      id: 'int_fix',
      block: 'morning',
      label: 'Soin cuir chevelu',
      frequency: 'interval',
      intervalDays: 2,
      repeatMode: 'fixed',
      anchorDate: '2026-12-20',
    });
    actions.addHabit({
      id: 'int_after',
      block: 'evening',
      label: 'Lavage complet',
      frequency: 'interval',
      intervalDays: 3,
      repeatMode: 'after_completion',
      anchorDate: '2026-12-20',
    });

    const fix = () => get().habits.find((h) => h.id === 'int_fix');
    const after = () => get().habits.find((h) => h.id === 'int_after');

    // Fixe tous les 2 j depuis 20 déc -> due 20 & 22, pas 21
    expect(isHabitDueOn(get(), fix(), '2026-12-20')).toBe(true);
    expect(isHabitDueOn(get(), fix(), '2026-12-21')).toBe(false);
    expect(intervalStatus(get(), fix(), '2026-12-21')).toEqual({
      due: false,
      nextDue: '2026-12-22',
      daysUntil: 1,
    });
    expect(dayFloor(get(), '2026-12-21', 'global').total).toBe(6); // 5 base + int_after (ancrée au 20, jamais faite)

    // Après réalisation (3 j) : faite le 21 -> non due 22/23, due le 24
    actions.toggleHabit('2026-12-21', 'int_after');
    expect(isHabitDueOn(get(), after(), '2026-12-21')).toBe(true);
    expect(isHabitDueOn(get(), after(), '2026-12-22')).toBe(false);
    expect(dayFloor(get(), '2026-12-22', 'global').total).toBe(6); // 5 base + int_fix due le 22
    expect(dayFloor(get(), '2026-12-23', 'global').total).toBe(5); // ni int_fix ni int_after dues le 23
    expect(intervalStatus(get(), after(), '2026-12-22')).toEqual({
      due: false,
      nextDue: '2026-12-24',
      daysUntil: 2,
    });
    expect(isHabitDueOn(get(), after(), '2026-12-24')).toBe(true);
  });
});

describe('To-Do intemporelles', () => {
  it('ajoute, archive, restaure, supprime et vide les archives sans toucher au score quotidien', () => {
    const { get, actions } = setupSample();
    actions.addTodo({ id: 't1', text: 'Prendre RDV contrôle technique', priority: true, tag: 'Auto/Moto', deadline: '2027-01-15' });
    expect(get().todos).toHaveLength(1);
    expect(dayFloor(get(), '2026-12-28', 'global').total).toBe(5);

    actions.completeTodo('t1');
    expect(get().todos[0].completedAt).toBeTruthy();

    actions.restoreTodo('t1');
    expect(get().todos[0].completedAt).toBeNull();

    actions.completeTodo('t1');
    actions.addTodo({ id: 't2', text: 'Tâche active restante' });
    actions.clearArchivedTodos();
    expect(get().todos.map((t) => t.id)).toEqual(['t2']);
  });
});
