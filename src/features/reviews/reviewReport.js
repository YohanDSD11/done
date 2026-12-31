import { addDays, formatShort } from '../../lib/dates.js';
import { SLEEP_GOAL_MIN, avgClockMinutes, sleepMethodNote } from '../../lib/sleep.js';
import {
  dayValue,
  firstLogKey,
  floorHabits,
  habitFrequency,
  habitLinkGroup,
  isHabitDueOn,
  isNeutralDay,
  isReducedActive,
  streak,
  trackerPercent,
  weeklySummary,
} from '../../lib/stats.js';
import { fmtClock, fmtDuration, fmtValue, hmToLabel } from '../../lib/time.js';

const FINAL_PROMPT =
  "Analyse ces données de manière factuelle et directe (sans blabla ni jugement). Aide-moi à formuler pour ce bilan : 1) les faits marquants, 2) les points de blocage principaux, 3) un ajustement concret et réaliste pour la suite.";

/**
 * Calcule les bornes et statistiques factuelles d'un bilan sur la période écoulée
 * depuis le bilan précédent (en excluant par défaut la journée en cours non terminée).
 */
export function buildReviewReport(state, review, allReviews, today) {
  const sorted = [...allReviews]
    .filter((r) => r.date)
    .sort((a, b) => a.date.localeCompare(b.date));
  const idx = sorted.findIndex((r) => r.id === review.id);
  const prevReview = idx > 0 ? sorted[idx - 1] : null;
  const prevWithSnap =
    idx > 0
      ? [...sorted.slice(0, idx)].reverse().find((r) => r.snapshot && (Object.keys(r.snapshot.trackers ?? {}).length > 0 || (r.snapshot.checkedIds ?? []).length > 0 || r.status === 'done'))
      : null;

  const yesterday = addDays(today, -1);
  const first = firstLogKey(state);
  const isRetroPast = Boolean(review.date && review.date < today);

  // Par défaut, s'arrête à hier (dernier jour terminé) sauf si le bilan est antérieur à aujourd'hui
  const endKey = isRetroPast ? review.date : yesterday;
  let startKey = prevReview ? addDays(prevReview.date, 1) : first || addDays(endKey, -29);
  if (first && startKey < first) startKey = first;

  const statsKeys = [];
  if (startKey <= endKey) {
    for (let k = startKey; k <= endKey; k = addDays(k, 1)) statsKeys.push(k);
  }
  const displayStart = statsKeys.length ? startKey : today;
  const displayEnd = statsKeys.length ? endKey : today;
  const excludesToday = !isRetroPast;

  // Suivi du plancher sur les jours terminés
  const evaluateFilter = (filter) => {
    let validated = 0;
    let activeDays = 0;
    let neutralDays = 0;
    for (const k of statsKeys) {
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

  // Mode sur la période
  const reducedDays = statsKeys.filter((k) => isReducedActive(state.settings, k)).length;
  let modeLabel = 'Normal';
  if (statsKeys.length === 0) {
    modeLabel = isReducedActive(state.settings, today) ? 'Période allégée' : 'Normal';
  } else if (reducedDays === statsKeys.length) {
    modeLabel = 'Période allégée';
  } else if (reducedDays > 0) {
    modeLabel = `${reducedDays}/${statsKeys.length} j en période allégée`;
  }

  // Régularité par unité de plancher (les paires liées comme Douche matin/soir sont fusionnées)
  const floorUnits = new Map();
  for (const h of state.habits) {
    if (h.block === 'bonus' || habitFrequency(h) === 'weekly') continue;
    const group = habitLinkGroup(h);
    const unitKey = group ? `group:${group}` : `habit:${h.id}`;
    if (!floorUnits.has(unitKey)) {
      floorUnits.set(unitKey, {
        key: unitKey,
        group,
        members: [],
        done: 0,
        total: 0,
        skipped: 0,
      });
    }
    floorUnits.get(unitKey).members.push(h);
  }

  for (const k of statsKeys) {
    const log = state.logs[k];
    const doneSet = new Set(log?.done ?? []);
    const skipSet = new Set(log?.skipped ?? []);
    const activeIds = new Set(floorHabits(state, k).map((h) => h.id));

    for (const unit of floorUnits.values()) {
      const activeMembers = unit.members.filter((m) => activeIds.has(m.id));
      if (activeMembers.length === 0) continue;

      if (activeMembers.length === 1) {
        const m = activeMembers[0];
        if (m.tag === 'treatment' && skipSet.has(m.id)) {
          unit.skipped++;
          continue;
        }
        unit.total++;
        if (doneSet.has(m.id)) unit.done++;
      } else {
        // Paire liée : compte 1 fois par jour
        unit.total++;
        if (activeMembers.some((m) => doneSet.has(m.id))) unit.done++;
      }
    }
  }

  const unitLabel = (u) => {
    if (u.group === 'shower') return 'Douche (matin ou soir)';
    if (u.group) return `${u.members.map((m) => m.label).join(' / ')} (liées)`;
    const h = u.members[0];
    const block = h.block === 'morning' ? 'Matin' : 'Soir';
    return `${h.label} (${block})`;
  };

  const weakHabits = [...floorUnits.values()]
    .filter((u) => u.total > 0)
    .map((u) => ({ ...u, label: unitLabel(u), rate: u.done / u.total }))
    .filter((u) => u.rate < 1)
    .sort((a, b) => a.rate - b.rate)
    .slice(0, 3);

  // Habitudes clés de rythme (Écrans coupés / Au lit + Bonus : Repas, Sport)
  const screensUnit = [...floorUnits.values()].find((u) =>
    u.members.some((m) => m.screens || /écrans|au lit/i.test(m.label)),
  );

  const bonusStats = state.habits
    .filter((h) => h.block === 'bonus' && habitFrequency(h) !== 'weekly')
    .map((h) => {
      let total = 0;
      let done = 0;
      for (const k of statsKeys) {
        if (!isHabitDueOn(state, h, k)) continue;
        total++;
        if ((state.logs[k]?.done ?? []).includes(h.id)) done++;
      }
      return { habit: h, done, total };
    });

  const weeklyStats = state.habits
    .filter((h) => habitFrequency(h) === 'weekly')
    .map((h) => ({
      habit: h,
      summary: weeklySummary(state, h, displayStart, displayEnd, today),
    }));

  // Sommeil sur les jours terminés
  const sleeps = statsKeys.map((k) => state.logs[k]?.sleep).filter(Boolean);
  const sleepOk = sleeps.filter((s) => s.minutes >= SLEEP_GOAL_MIN).length;
  const avgDur = sleeps.length ? Math.round(sleeps.reduce((a, s) => a + s.minutes, 0) / sleeps.length) : null;
  const avgBed = avgClockMinutes(sleeps.map((s) => s.bedTime).filter(Boolean));
  const avgWake = avgClockMinutes(sleeps.map((s) => s.wakeTime).filter(Boolean));
  const latencyNote = sleepMethodNote(sleeps);

  // Kill-List + résumé par catégorie + deltas depuis le bilan précédent
  const kTotal = state.killlist.reduce((n, c) => n + c.items.length, 0);
  const kDone = state.killlist.reduce((n, c) => n + c.items.filter((i) => i.done).length, 0);
  const categorySummary = state.killlist
    .map((c) => `${c.name} ${c.items.filter((i) => i.done).length}/${c.items.length}`)
    .join(' · ');

  const prevSnap = prevWithSnap?.snapshot ?? null;
  const prevChecked = new Set(prevSnap?.checkedIds ?? []);
  const newlyValidated = [];
  for (const c of state.killlist) {
    for (const it of c.items) {
      if (it.done && !prevChecked.has(it.id)) newlyValidated.push(it.label);
    }
  }

  const trackers = state.killlist.flatMap((c) =>
    c.items
      .filter((i) => i.tracker)
      .map((i) => ({
        id: i.id,
        category: c.name,
        label: i.label,
        done: i.done,
        tracker: i.tracker,
        pct: trackerPercent(i.tracker),
      })),
  );

  // Génération du Markdown structuré
  const pct = (a, b) => (b > 0 ? `${Math.round((a / b) * 100)} %` : '—');
  const lines = [];
  lines.push(`# Bilan — ${review.title}${review.subtitle ? ` (${review.subtitle})` : ''}`);
  const daysNum = statsKeys.length;
  lines.push(
    `Période analysée : du ${formatShort(displayStart)} au ${formatShort(displayEnd)} (${daysNum} jour${
      daysNum > 1 ? 's' : ''
    }${excludesToday ? ' · journée en cours exclue des stats' : ''})`,
  );
  lines.push(`Contexte de la période : ${review.context?.trim() || '(à compléter)'}`);
  lines.push(`Mode : ${modeLabel}`);
  lines.push('');

  if (prevReview?.adjustment?.trim()) {
    lines.push(`## Ajustement décidé au bilan précédent (${prevReview.title})`);
    lines.push(prevReview.adjustment.trim());
    lines.push('');
  }

  lines.push('## Routine quotidienne (plancher)');
  lines.push(
    `- Validation globale (100 %) : ${globalStats.validated}/${globalStats.activeDays} j (${pct(
      globalStats.validated,
      globalStats.activeDays,
    )})`,
  );
  lines.push(
    `- Hygiène : ${hygieneStats.validated}/${hygieneStats.activeDays} j (${pct(
      hygieneStats.validated,
      hygieneStats.activeDays,
    )}) · série en cours : ${streak(state, today, 'hygiene')} j`,
  );
  if (treatmentStats) {
    lines.push(
      `- Traitement : ${treatmentStats.validated}/${treatmentStats.activeDays} j (${pct(
        treatmentStats.validated,
        treatmentStats.activeDays,
      )}) · série en cours : ${streak(state, today, 'treatment')} j${
        treatmentStats.neutralDays > 0 ? ` · ${treatmentStats.neutralDays} j non prévu` : ''
      }`,
    );
  }
  if (weakHabits.length > 0) {
    lines.push('- Habitudes les moins régulières :');
    for (const w of weakHabits) {
      lines.push(`  - ${w.label} : ${w.done}/${w.total} j (${pct(w.done, w.total)})`);
    }
  }

  // Habitudes clés de rythme
  const rhythmLines = [];
  if (screensUnit && screensUnit.total > 0) {
    rhythmLines.push(
      `  - ${screensUnit.members[0].label} : ${screensUnit.done}/${screensUnit.total} j (${pct(
        screensUnit.done,
        screensUnit.total,
      )})`,
    );
  }
  for (const b of bonusStats) {
    if (b.total === 0) continue; // masquée sur toute la période (ex. sport en période allégée)
    rhythmLines.push(`  - ${b.habit.label} : ${b.done}/${b.total} j (${pct(b.done, b.total)})`);
  }
  if (rhythmLines.length > 0) {
    lines.push('- Habitudes clés de rythme :');
    lines.push(...rhythmLines);
  }
  if (weeklyStats.length > 0) {
    lines.push('- Objectifs hebdomadaires :');
    for (const { habit, summary } of weeklyStats) {
      const { current, validatedWeeks, totalWeeks } = summary;
      const semLabel = current.allowOverTarget
        ? `${current.count}/${current.target}${current.validated ? ' validé' : ''} cette sem.`
        : current.count === current.target
          ? `${current.count}/${current.target} · max. respecté cette sem.`
          : current.count > current.target
            ? `${current.count}/${current.target} · plafond dépassé cette sem.`
            : `${current.count}/${current.target} (max. ${current.target}) cette sem.`;
      const histSuffix = current.allowOverTarget ? 'sem. validées' : 'sem. max. respecté';
      const histLabel = totalWeeks > 0 ? ` · ${validatedWeeks}/${totalWeeks} ${histSuffix}` : '';
      lines.push(`  - ${habit.label} : ${semLabel}${histLabel}`);
    }
  }
  lines.push('');

  lines.push('## Sommeil');
  if (sleeps.length === 0) {
    lines.push('- Aucune nuit enregistrée sur cette période.');
  } else {
    lines.push(`- Nuits enregistrées : ${sleeps.length}/${statsKeys.length} j`);
    lines.push(`- Objectif 7h30+ atteint : ${sleepOk}/${sleeps.length} nuits (${pct(sleepOk, sleeps.length)})`);
    lines.push(`- Durée moyenne : ${fmtDuration(avgDur)} (${latencyNote})`);
    lines.push(`- Coucher moyen : ${avgBed !== null ? fmtClock(avgBed) : 'non renseigné'}`);
    lines.push(`- Réveil moyen : ${avgWake !== null ? fmtClock(avgWake) : 'non renseigné'}`);
    const lastNight = sleeps[sleeps.length - 1];
    if (lastNight?.bedTime && lastNight?.wakeTime) {
      lines.push(
        `- Dernière nuit enregistrée : ${lastNight.label || fmtDuration(lastNight.minutes)} (${hmToLabel(
          lastNight.bedTime,
        )} → ${hmToLabel(lastNight.wakeTime)})`,
      );
    }
  }
  lines.push('');

  if (kTotal > 0) {
    lines.push(`## Objectifs (Kill-List) : ${kDone}/${kTotal} validés`);
    if (categorySummary) lines.push(`- Catégories : ${categorySummary}`);
    lines.push(
      `- Validés sur la période : ${newlyValidated.length > 0 ? newlyValidated.join(', ') : 'Aucun'}`,
    );
    const hasPrevTrackers = prevSnap && Object.keys(prevSnap.trackers ?? {}).length > 0;
    for (const t of trackers) {
      const pctStr = t.pct !== null ? ` (${t.pct} %)` : '';
      let deltaStr = '';
      if (hasPrevTrackers && typeof prevSnap.trackers[t.id] === 'number') {
        const d = t.tracker.current - prevSnap.trackers[t.id];
        const sign = d > 0 ? '+' : '';
        deltaStr = ` · Δ ${sign}${fmtValue(d, t.tracker.unit)}`;
      } else if (!prevSnap) {
        deltaStr = ' (1er relevé)';
      }
      lines.push(
        `- ${t.label} : ${fmtValue(t.tracker.current, t.tracker.unit)} / ${fmtValue(
          t.tracker.target,
          t.tracker.unit,
        )}${pctStr}${deltaStr}${t.done ? ' [coché]' : ''}`,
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
  lines.push(FINAL_PROMPT);

  return {
    startKey: displayStart,
    endKey: displayEnd,
    daysCount: statsKeys.length,
    excludesToday,
    text: lines.join('\n'),
  };
}
