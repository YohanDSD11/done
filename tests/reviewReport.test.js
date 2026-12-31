import { describe, expect, it } from 'vitest';
import { createEmptyState, normalizeState } from '../src/storage/schema.js';
import { createActions } from '../src/state/actions.js';
import { buildSleepFromBedtime } from '../src/lib/sleep.js';
import { trackerPercent } from '../src/lib/stats.js';
import { buildReviewReport } from '../src/features/reviews/reviewReport.js';

describe('trackerPercent (progression cohérente)', () => {
  it('calcule les % depuis la vraie valeur de départ et gère les cas sans départ ou égaux', () => {
    expect(trackerPercent({ start: -5000, target: 0, current: -4750, unit: '€' })).toBe(5);
    expect(trackerPercent({ start: 60, target: 70, current: 64, unit: 'kg' })).toBe(40);
    expect(trackerPercent({ start: 50, target: 80, current: 65, unit: 'kg' })).toBe(50);
    // 0 kg -> 80 kg sans valeur de départ réelle : pas de % trompeur
    expect(trackerPercent({ start: 0, target: 80, current: 65, unit: 'kg' })).toBeNull();
    // cible === départ : pas de division par zéro
    expect(trackerPercent({ start: 100, target: 100, current: 100, unit: '€' })).toBeNull();
  });
});

describe('buildReviewReport (export bilan amélioré)', () => {
  function baseFixture() {
    let state = createEmptyState();
    state.settings.trackTreatment = true;
    state.settings.reducedPeriod = { enabled: true, start: '2026-12-21', end: '2026-12-28' };
    state.habits = [
      { id: 'tm', block: 'morning', label: 'Prise de traitement', hint: '', tag: 'treatment', linkGroup: '', pauseable: false, secondDose: false, screens: false },
      { id: 'dm', block: 'morning', label: 'Douche', hint: '', tag: 'hygiene', linkGroup: '', pauseable: false, secondDose: false, screens: false },
      { id: 'ds', block: 'evening', label: 'Douche', hint: '', tag: 'hygiene', linkGroup: '', pauseable: false, secondDose: false, screens: false },
      { id: 'ec', block: 'evening', label: 'Écrans coupés / Au lit', hint: '', tag: null, linkGroup: '', pauseable: false, secondDose: false, screens: true },
      { id: 'rp', block: 'bonus', label: 'Repas équilibrés', hint: '', tag: null, linkGroup: '', pauseable: false, secondDose: false, screens: false },
      { id: 'sp', block: 'bonus', label: 'Séance de sport', hint: '', tag: null, linkGroup: '', pauseable: true, secondDose: false, screens: false },
    ];
    state.killlist = [
      {
        id: 'c1',
        name: 'Trading',
        items: [{ id: 'k1', label: 'Rentabilité nette', done: false, tracker: { start: -5000, target: 0, current: -4750, unit: '€' } }],
      },
      {
        id: 'c2',
        name: 'Physique & Style',
        items: [
          { id: 'k2', label: '80 kg au bench', done: false, tracker: { start: 0, target: 80, current: 65, unit: 'kg' } },
          { id: 'k3', label: 'Tri des anciennes pièces', done: true, tracker: null },
        ],
      },
    ];
    const act = createActions((fn) => {
      state = structuredClone(state);
      fn(state);
    });
    return { get: () => state, act };
  }

  it('exclut aujourd’hui, fusionne Douche matin/soir, masque le sport si allégé et calcule les deltas', () => {
    const { get, act } = baseFixture();

    const r0 = {
      id: 'r0',
      date: '2026-12-20',
      title: 'Check initial',
      subtitle: '',
      context: '',
      status: 'done',
      highlights: '',
      blockers: '',
      adjustment: 'Couper les écrans plus tôt',
      snapshot: {
        date: '2026-12-20',
        floor30d: 0,
        sleepAvg14d: null,
        killDone: 0,
        killTotal: 3,
        checkedIds: [],
        trackers: { k1: -5029, k2: 60 },
      },
    };
    const r1 = {
      id: 'r1',
      date: '2027-01-17',
      title: 'Check éclair',
      subtitle: 'Routine plancher',
      context: 'Vacances de Noël, rythme calme',
      status: 'upcoming',
      highlights: '',
      blockers: '',
      adjustment: '',
      snapshot: null,
    };
    get().reviews.push(r0, r1);

    // 21 déc : douche matin, traitement + écrans + repas + nuit 7h30
    for (const id of ['tm', 'dm', 'ec', 'rp']) act.toggleHabit('2026-12-21', id);
    act.setSleep(
      '2026-12-21',
      buildSleepFromBedtime({ bedTime: '00:15', wakeTime: '08:00', latencyMin: 15 }),
    );

    // 22 déc : douche SOIR (pas matin), traitement non prévu, écrans manqués
    act.toggleSkipHabit('2026-12-22', 'tm');
    act.toggleHabit('2026-12-22', 'ds');

    // 23 déc (aujourd'hui, non fini) : rien de coché -> doit être EXCLU des stats !
    act.toggleHabit('2026-12-23', 'tm');

    const report = buildReviewReport(get(), r1, get().reviews, '2026-12-23');
    expect(report.startKey).toBe('2026-12-21');
    expect(report.endKey).toBe('2026-12-22');
    expect(report.excludesToday).toBe(true);

    const t = report.text;
    // Période + aujourd'hui exclu + contexte + mode
    expect(t).toContain('journée en cours exclue des stats');
    expect(t).toContain('Contexte de la période : Vacances de Noël, rythme calme');
    expect(t).toContain('Mode : Période allégée');
    // Douche fusionnée (2/2 = 100%, ne figure pas dans les habitudes les moins régulières)
    expect(t).not.toContain('Douche (Matin)');
    expect(t).not.toContain('Douche (Soir)');
    expect(t).toContain('Écrans coupés / Au lit : 1/2 j (50 %)');
    expect(t).toContain('Repas équilibrés : 1/2 j (50 %)');
    // Sport masqué sur toute la période allégée -> absent
    expect(t).not.toContain('Séance de sport');
    // Séries & sommeil avec marge précisée
    expect(t).toContain('série en cours :');
    expect(t).toContain("marge d'endormissement de 15 min déduite");
    expect(t).toContain('Coucher moyen : 00h15');
    expect(t).toContain('Réveil moyen : 8h00');
    // Kill-List : catégories, validés sur la période, % cohérents et deltas
    expect(t).toContain('Catégories : Trading 0/1 · Physique & Style 1/2');
    expect(t).toContain('Validés sur la période : Tri des anciennes pièces');
    expect(t).toContain('Rentabilité nette : -4\u00a0750\u00a0€ / 0\u00a0€ (5 %) · Δ +279\u00a0€');
    expect(t).toContain('80 kg au bench : 65\u00a0kg / 80\u00a0kg · Δ +5\u00a0kg');
    expect(t).not.toContain('(81 %)');
    // Consigne finale exacte
    expect(t).toContain(
      'Analyse ces données de manière factuelle et directe (sans blabla ni jugement). Aide-moi à formuler pour ce bilan : 1) les faits marquants, 2) les points de blocage principaux, 3) un ajustement concret et réaliste pour la suite.',
    );
  });

  it('reste rétrocompatible avec les anciens snapshots/bilans sans contexte ni trackers', () => {
    const legacy = normalizeState({
      app: 'done',
      version: 1,
      reviews: [{ id: 'r1', date: '2027-01-17', title: 'Check', status: 'done', snapshot: { date: '2027-01-17', floor30d: 10 } }],
    });
    expect(legacy.reviews[0].context).toBe('');
    expect(legacy.reviews[0].snapshot.checkedIds).toEqual([]);
    expect(legacy.reviews[0].snapshot.trackers).toEqual({});
  });

  it('inclut les tâches hebdomadaires et évalue les tâches N jours uniquement sur échéance', () => {
    let st = createEmptyState();
    const act = createActions((fn) => {
      st = structuredClone(st);
      fn(st);
    });
    act.addHabit({
      id: 'w1',
      block: 'bonus',
      label: 'Séance hebdo',
      frequency: 'weekly',
      weeklyTarget: 2,
    });
    act.addHabit({
      id: 'w2',
      block: 'bonus',
      label: 'Soin plafonné',
      frequency: 'weekly',
      weeklyTarget: 2,
      allowOverTarget: false,
    });
    act.addHabit({
      id: 'i1',
      block: 'bonus',
      label: 'Soin 1j/2',
      frequency: 'interval',
      intervalDays: 2,
      repeatMode: 'fixed',
      anchorDate: '2026-12-21',
    });
    act.addReview({ id: 'r1', date: '2026-12-28', title: 'Bilan test', status: 'upcoming' });

    // 21 déc (due pour i1) + 2 checks hebdo min + 2 checks hebdo max (sem. précédente + sem. en cours)
    act.toggleHabit('2026-12-21', 'i1');
    act.toggleHabit('2026-12-21', 'w1');
    act.toggleHabit('2026-12-24', 'w1');
    act.toggleHabit('2026-12-22', 'w2');
    act.toggleHabit('2026-12-25', 'w2');
    act.toggleHabit('2026-12-28', 'w2');
    act.toggleHabit('2026-12-29', 'w2');

    const { text } = buildReviewReport(st, st.reviews[0], st.reviews, '2026-12-29');
    // Du 21 au 28 déc : i1 est due 21, 23, 25, 27 = 4 jours, cochée 1 fois -> 1/4 j
    expect(text).toContain('Soin 1j/2 : 1/4 j (25 %)');
    expect(text).toContain('Séance hebdo : ');
    expect(text).toContain('1/1 sem. validées');
    expect(text).toContain('Soin plafonné : 2/2 · max. respecté cette sem.');
    expect(text).toContain('2/2 sem. max. respecté');
  });
});
