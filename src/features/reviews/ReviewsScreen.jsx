import { useState } from 'react';
import { Check, Copy, Plus, Share2 } from 'lucide-react';
import { useStore } from '../../state/StoreContext.jsx';
import { useNav } from '../../state/NavContext.jsx';
import ScreenHeader from '../../components/layout/ScreenHeader.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import { EmptyState } from '../../components/ui/kit.jsx';
import { formatShort } from '../../lib/dates.js';
import { countValidated, lastDays, sleepAverage } from '../../lib/stats.js';
import ReviewCard from './ReviewCard.jsx';
import ReviewSheet from './ReviewSheet.jsx';
import { buildReviewReport } from './reviewReport.js';

export default function ReviewsScreen() {
  const { state, actions } = useStore();
  const { today, setTab } = useNav();
  const [target, setTarget] = useState(null);
  const [aiReport, setAiReport] = useState(null); // { title, startKey, endKey, text }
  const [copied, setCopied] = useState(false);

  const reviews = [...state.reviews].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  // Prochain bilan à faire : le premier "À venir" dont la date n'est pas passée (sinon le premier "À venir").
  const nextId = (reviews.find((r) => r.status === 'upcoming' && r.date >= today) ?? reviews.find((r) => r.status === 'upcoming'))?.id;

  const save = (id, data) => (id ? actions.updateReview(id, data) : actions.addReview(data));

  const buildSnapshot = () => {
    const kTotal = state.killlist.reduce((n, c) => n + c.items.length, 0);
    const kDone = state.killlist.reduce((n, c) => n + c.items.filter((i) => i.done).length, 0);
    const avg = sleepAverage(state, lastDays(today, 14));
    const checkedIds = [];
    const trackers = {};
    for (const c of state.killlist) {
      for (const it of c.items) {
        if (it.done) checkedIds.push(it.id);
        if (it.tracker) trackers[it.id] = it.tracker.current;
      }
    }
    return {
      date: today,
      floor30d: countValidated(state, today, 30, 'global'),
      sleepAvg14d: avg ? Math.round(avg) : null,
      killDone: kDone,
      killTotal: kTotal,
      checkedIds,
      trackers,
    };
  };

  const handleUpdate = (r, patch) => {
    if (patch.status === 'done') {
      actions.updateReview(r.id, { ...patch, snapshot: buildSnapshot() });
    } else {
      actions.updateReview(r.id, patch);
    }
  };

  const openAi = (r) => {
    const report = buildReviewReport(state, r, reviews, today);
    setCopied(false);
    setAiReport({ title: r.title, ...report });
  };

  const copyReport = async () => {
    if (!aiReport) return;
    try {
      await navigator.clipboard.writeText(aiReport.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      /* fallback sélection manuelle dans le textarea */
    }
  };

  const shareReport = async () => {
    if (!aiReport || !navigator.share) return;
    try {
      await navigator.share({ title: `Bilan — ${aiReport.title}`, text: aiReport.text });
    } catch {
      /* annulé */
    }
  };

  return (
    <>
      <ScreenHeader
        title="Bilans"
        subtitle="Points de contrôle"
        actions={
          <button className="icon-btn text-amber" onClick={() => setTarget({})} aria-label="Ajouter un bilan">
            <Plus size={21} />
          </button>
        }
      />

      {reviews.length === 0 ? (
        <EmptyState
          title="Aucun bilan prévu"
          text="Ajoute tes points de contrôle (date, titre) ou importe une sauvegarde depuis les Réglages."
        >
          <button className="btn btn-primary" onClick={() => setTarget({})}>
            Ajouter un bilan
          </button>
          <button className="btn" onClick={() => setTab('settings')}>
            Importer une sauvegarde
          </button>
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <ReviewCard
              key={r.id}
              review={r}
              today={today}
              next={r.id === nextId}
              onEdit={() => setTarget(r)}
              onUpdate={(patch) => handleUpdate(r, patch)}
              onRefreshSnapshot={() => actions.updateReview(r.id, { snapshot: buildSnapshot() })}
              onPrepareAi={() => openAi(r)}
            />
          ))}
        </div>
      )}

      <ReviewSheet target={target} onClose={() => setTarget(null)} onSave={save} onDelete={actions.deleteReview} />

      <Sheet open={!!aiReport} onClose={() => setAiReport(null)} title="Synthèse pour l'IA">
        {aiReport && (
          <>
            <p className="text-xs text-mute leading-relaxed">
              Données calculées du {formatShort(aiReport.startKey)} au {formatShort(aiReport.endKey)}
              {aiReport.excludesToday ? ' (journée en cours exclue des stats)' : ''}. Copie ce résumé et colle-le dans
              l'IA de ton choix pour en discuter et préparer ton bilan.
            </p>
            <textarea
              readOnly
              value={aiReport.text}
              onClick={(e) => e.target.select()}
              className="w-full h-64 resize-none rounded-xl bg-canvas border border-line p-3 text-ink font-mono text-xs leading-relaxed focus:outline-none focus:border-amber/60"
            />
            <div className="flex gap-2">
              <button className="btn btn-primary flex-1" onClick={copyReport}>
                {copied ? (
                  <>
                    <Check size={16} /> Copié !
                  </>
                ) : (
                  <>
                    <Copy size={16} /> Copier le résumé
                  </>
                )}
              </button>
              {typeof navigator.share === 'function' && (
                <button className="btn px-3" onClick={shareReport} aria-label="Partager">
                  <Share2 size={16} />
                </button>
              )}
            </div>
          </>
        )}
      </Sheet>
    </>
  );
}
