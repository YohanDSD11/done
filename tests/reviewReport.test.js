import { describe, expect, it } from 'vitest';
import { createEmptyState } from '../src/storage/schema.js';
import { createActions } from '../src/state/actions.js';
import { buildSleepFromDuration } from '../src/lib/sleep.js';
import { buildReviewReport } from '../src/features/reviews/reviewReport.js';

describe('buildReviewReport (synthèse bilan pour IA)', () => {
  it('compile la période depuis le bilan précédent avec métriques, habitudes faibles, sommeil et trackers', () => {
    let state = createEmptyState();
    state.settings.trackTreatment = true;
    state.habits = [
      { id: 'tm', block: 'morning', label: 'Traitement', hint: '', tag: 'treatment', linkGroup: '', pauseable: false, secondDose: false, screens: false },
      { id: 'dm', block: 'morning', label: 'Douche', hint: '', tag: 'hygiene', linkGroup: '', pauseable: false, secondDose: false, screens: false },
      { id: 'ec', block: 'evening', label: 'Au lit', hint: '', tag: null, linkGroup: '', pauseable: false, secondDose: false, screens: true },
      { id: 'sp', block: 'bonus', label: 'Sport', hint: '', tag: null, linkGroup: '', pauseable: false, secondDose: false, screens: false },
    ];
    state.killlist = [
      {
        id: 'c1',
        name: 'Finances',
        items: [{ id: 'k1', label: 'Épargne', done: false, tracker: { start: 0, target: 1000, current: 400, unit: '€' } }],
      },
    ];
    const r0 = {
      id: 'r0',
      date: '2026-12-20',
      title: 'Check initial',
      subtitle: '',
      status: 'done',
      highlights: '',
      blockers: '',
      adjustment: 'Couper les écrans à 23h',
    };
    const r1 = {
      id: 'r1',
      date: '2026-12-29',
      title: 'Bilan T1',
      subtitle: 'Routine',
      status: 'upcoming',
      highlights: '',
      blockers: '',
      adjustment: '',
    };
    state.reviews = [r0, r1];

    const act = createActions((fn) => {
      state = structuredClone(state);
      fn(state);
    });

    // 21 déc : tout fait + sport + nuit 7h30
    for (const id of ['tm', 'dm', 'ec', 'sp']) act.toggleHabit('2026-12-21', id);
    act.setSleep('2026-12-21', buildSleepFromDuration({ minutes: 450, label: '7h30+', wakeTime: '08:00', latencyMin: 15 }));

    // 22 déc : traitement non prévu, douche faite, écrans manqués
    act.toggleSkipHabit('2026-12-22', 'tm');
    act.toggleHabit('2026-12-22', 'dm');

    const report = buildReviewReport(state, r1, state.reviews, '2026-12-29');
    expect(report.startKey).toBe('2026-12-21');
    expect(report.endKey).toBe('2026-12-29');
    expect(report.text).toContain('Couper les écrans à 23h');
    expect(report.text).toContain('1 j non prévu');
    expect(report.text).toContain('Au lit (Soir)');
    expect(report.text).toContain('Sport (1×)');
    expect(report.text).toContain('Coucher moyen : 00h15');
    expect(report.text).toContain('Réveil moyen : 8h00');
    expect(report.text).toContain('Épargne : 400\u00a0€ / 1\u00a0000\u00a0€ (40 %)');
  });
});
