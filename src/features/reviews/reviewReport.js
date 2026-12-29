import { addDays, diffDays, formatShort } from '../../lib/dates.js';
import { SLEEP_GOAL_MIN, avgClockMinutes } from '../../lib/sleep.js';
import {
  dayValue,
  firstLogKey,
  floorHabits,
  isHabitHidden,
  isNeutralDay,
  trackerRatio,
} from '../../lib/stats.js';
import { fmtClock, fmtDuration, fmtValue, hmToLabel } from '../../lib/time.js';

/**
 * Calcule les bornes et statistiques factuelles d'un bilan sur la période écoulée
 * depuis le bilan précédent (ou le premier jour suivi).
 */
export function buildReviewReport(state, review, allReviews, today) {
  const sorted = [...allReviews]
    .filter((r) => r.date)
    .sort((a, b) => a.date.localeCompare(b.date));
  const idx = sorted.findIndex((r) => r.id === review.id);
  const prevReview = idx > 0 ? sorted[idx - 1] : null;

  const endKey = review.date && review.date < today ? review.date : today;
  const first = firstLogKey(state);
  let startKey = prevReview ? addDays(prevReview.date, 1) : first || addDays(endKey, -29);
  if (first && startKey < first) startKey = first;
  if (startKey > endKey) startKey = endKey;

  const keys = [];
  for (let k = startKey; k <= endKey; k = addDays(k, 1)) keys.push(k);

  // Suivi du plancher sur la période
  const evaluateFilter = (filter) => {
    let validated = 0;
    let activeDays = 0;
    let neutralDays = 0;
    for (const k of keys) {
      if (isNeutralDay(state, k, filter)) {
        neutralDays++;
        continue;
      }
      const v = dayValue(state, k, filter);
      if (v !== null) {
        activeDays++;
        if (v === 1) validated++;
      }
    }
    return { validated, activeDays, neutralDays };
  };

  const globalStats = evaluateFilter('global');
  const hygieneStats = evaluateFilter('hygiene');
  const treatmentStats = state.settings.trackTreatment ? evaluateFilter('treatment') : null;

  // Régularité par habitude du plancher et bonus
  const floorCounts = new Map();
  const bonusCounts = new Map();
  for (const h of state.habits) {
    if (h.block === 'bonus') bonusCounts.set(h.id, { habit: h, done: 0 });
    else floorCounts.set(h.id, { habit: h, done: 0, total: 0, skipped: 0 });
  }

  for (const k of keys) {
    const log = state.logs[k];
    const doneSet = new Set(log?.done ?? []);
    const skipSet = new Set(log?.skipped ?? []);
    const activeIds = new Set(floorHabits(state, k).map((h) => h.id));

    for (const entry of floorCounts.values()) {
      if (!activeIds.has(entry.habit.id)) continue;
      if (entry.habit.tag === 'treatment' && skipSet.has(entry.habit.id)) {
        entry.skipped++;
        continue;
      }
      entry.total++;
      if (doneSet.has(entry.habit.id)) entry.done++;
    }
    for (const entry of bonusCounts.values()) {
      if (!isHabitHidden(state.settings, entry.habit, k) && doneSet.has(entry.habit.id)) {
        entry.done++;
      }
    }
  }

  const weakHabits = [...floorCounts.values()]
    .filter((e) => e.total > 0)
    .map((e) => ({ ...e, rate: e.done / e.total }))
    .filter((e) => e.rate < 1)
    .sort((a, b) => a.rate - b.rate)
    .slice(0, 3);

  // Sommeil sur la période
  const sleeps = keys.map((k) => state.logs[k]?.sleep).filter(Boolean);
  const sleepOk = sleeps.filter((s) => s.minutes >= SLEEP_GOAL_MIN).length;
  const avgDur = sleeps.length ? Math.round(sleeps.reduce((a, s) => a + s.minutes, 0) / sleeps.length) : null;
  const avgBed = avgClockMinutes(sleeps.map((s) => s.bedTime).filter(Boolean));
  const avgWake = avgClockMinutes(sleeps.map((s) => s.wakeTime).filter(Boolean));

  // Kill-List
  const kTotal = state.killlist.reduce((n, c) => n + c.items.length, 0);
  const kDone = state.killlist.reduce((n, c) => n + c.items.filter((i) => i.done).length, 0);
  const trackers = state.killlist.flatMap((c) =>
    c.items
      .filter((i) => i.tracker)
      .map((i) => ({
        category: c.name,
        label: i.label,
        done: i.done,
        tracker: i.tracker,
        pct: Math.round(trackerRatio(i.tracker) * 100),
      })),
  );

  // Génération du texte Markdown structuré
  const pct = (a, b) => (b > 0 ? `${Math.round((a / b) * 100)} %` : '—');
  const lines = [];
  lines.push(`# Bilan — ${review.title}${review.subtitle ? ` (${review.subtitle})` : ''}`);
  lines.push(
    `Période analysée : du ${formatShort(startKey)} au ${formatShort(endKey)} (${diffDays(endKey, startKey) + 1} jours)`,
  );
  lines.push('');

  if (prevReview?.adjustment?.trim()) {
    lines.push(`## Ajustement décidé au bilan précédent (${prevReview.title})`);
    lines.push(prevReview.adjustment.trim());
    lines.push('');
  }

  lines.push('## Routine quotidienne (plancher)');
  lines.push(
    `- Validation globale (100 %) : ${globalStats.validated}/${globalStats.activeDays} j (${pct(globalStats.validated, globalStats.activeDays)})`,
  );
  lines.push(
    `- Hygiène : ${hygieneStats.validated}/${hygieneStats.activeDays} j (${pct(hygieneStats.validated, hygieneStats.activeDays)})`,
  );
  if (treatmentStats) {
    lines.push(
      `- Traitement : ${treatmentStats.validated}/${treatmentStats.activeDays} j (${pct(treatmentStats.validated, treatmentStats.activeDays)})${
        treatmentStats.neutralDays > 0 ? ` · ${treatmentStats.neutralDays} j non prévu` : ''
      }`,
    );
  }
  if (weakHabits.length > 0) {
    lines.push('- Habitudes les moins régulières :');
    for (const w of weakHabits) {
      const block = w.habit.block === 'morning' ? 'Matin' : 'Soir';
      lines.push(`  - ${w.habit.label} (${block}) : ${w.done}/${w.total} j (${pct(w.done, w.total)})`);
    }
  }
  const activeBonus = [...bonusCounts.values()].filter((b) => b.done > 0);
  if (activeBonus.length > 0) {
    lines.push(
      `- Bonus : ${activeBonus.map((b) => `${b.habit.label} (${b.done}×)`).join(', ')}`,
    );
  }
  lines.push('');

  lines.push('## Sommeil');
  if (sleeps.length === 0) {
    lines.push('- Aucune nuit enregistrée sur cette période.');
  } else {
    lines.push(`- Nuits enregistrées : ${sleeps.length}/${keys.length} j`);
    lines.push(`- Objectif 7h30+ atteint : ${sleepOk}/${sleeps.length} nuits (${pct(sleepOk, sleeps.length)})`);
    lines.push(`- Durée moyenne : ${fmtDuration(avgDur)}`);
    if (avgBed !== null) lines.push(`- Coucher moyen : ${fmtClock(avgBed)}`);
    if (avgWake !== null) lines.push(`- Réveil moyen : ${fmtClock(avgWake)}`);
    const lastNight = sleeps[sleeps.length - 1];
    if (lastNight?.bedTime && lastNight?.wakeTime) {
      lines.push(
        `- Dernière nuit enregistrée : ${lastNight.label || fmtDuration(lastNight.minutes)} (${hmToLabel(lastNight.bedTime)} → ${hmToLabel(lastNight.wakeTime)})`,
      );
    }
  }
  lines.push('');

  if (kTotal > 0) {
    lines.push(`## Objectifs (Kill-List) : ${kDone}/${kTotal} validés`);
    for (const t of trackers) {
      lines.push(
        `- ${t.label} : ${fmtValue(t.tracker.current, t.tracker.unit)} / ${fmtValue(t.tracker.target, t.tracker.unit)} (${t.pct} %)${
          t.done ? ' [coché]' : ''
        }`,
      );
    }
    lines.push('');
  }

  if (review.highlights.trim() || review.blockers.trim() || review.adjustment.trim()) {
    lines.push('## Notes déjà saisies');
    if (review.highlights.trim()) lines.push(`- Faits marquants : ${review.highlights.trim()}`);
    if (review.blockers.trim()) lines.push(`- Points de blocage : ${review.blockers.trim()}`);
    if (review.adjustment.trim()) lines.push(`- Ajustement : ${review.adjustment.trim()}`);
    lines.push('');
  }

  lines.push('---');
  lines.push(
    "Analyse ces données de manière factuelle et directe (sans blabla ni jugement). Aide-moi à formuler pour ce bilan : 1) les faits marquants, 2) les points de blocage principaux, 3) un ajustement concret et réaliste pour la suite.",
  );

  return {
    startKey,
    endKey,
    daysCount: keys.length,
    text: lines.join('\n'),
  };
}
