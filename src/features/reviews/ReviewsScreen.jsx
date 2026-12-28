import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useStore } from '../../state/StoreContext.jsx';
import { useNav } from '../../state/NavContext.jsx';
import ScreenHeader from '../../components/layout/ScreenHeader.jsx';
import { EmptyState } from '../../components/ui/kit.jsx';
import ReviewCard from './ReviewCard.jsx';
import ReviewSheet from './ReviewSheet.jsx';

export default function ReviewsScreen() {
  const { state, actions } = useStore();
  const { today, setTab } = useNav();
  const [target, setTarget] = useState(null);

  const reviews = [...state.reviews].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  // Prochain bilan à faire : le premier "À venir" dont la date n'est pas passée (sinon le premier "À venir").
  const nextId = (reviews.find((r) => r.status === 'upcoming' && r.date >= today) ?? reviews.find((r) => r.status === 'upcoming'))?.id;

  const save = (id, data) => (id ? actions.updateReview(id, data) : actions.addReview(data));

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
              onUpdate={(patch) => actions.updateReview(r.id, patch)}
            />
          ))}
        </div>
      )}

      <ReviewSheet target={target} onClose={() => setTarget(null)} onSave={save} onDelete={actions.deleteReview} />
    </>
  );
}
