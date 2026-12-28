import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import Sheet, { ConfirmSheet } from '../../components/ui/Sheet.jsx';
import { Field, Segmented, Switch } from '../../components/ui/kit.jsx';

const BLOCKS = [
  { value: 'morning', label: 'Matin' },
  { value: 'evening', label: 'Soir' },
  { value: 'bonus', label: 'Bonus' },
];
const TAGS = [
  { value: null, label: 'Aucune' },
  { value: 'treatment', label: 'Traitement' },
  { value: 'hygiene', label: 'Hygiène' },
];

/** `habit` = habitude existante, ou { block } pour une nouvelle. */
export default function HabitSheet({ habit, onClose, onSave, onDelete }) {
  const isNew = habit && !habit.id;
  const [form, setForm] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (habit) {
      setForm({
        label: '',
        hint: '',
        tag: null,
        sport: false,
        secondDose: false,
        screens: false,
        ...habit,
      });
    }
  }, [habit]);

  if (!habit || !form) return null;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const canSave = form.label.trim().length > 0;

  const save = () => {
    if (!canSave) return;
    const { id, ...rest } = form;
    onSave(id, { ...rest, label: form.label.trim(), hint: form.hint.trim() });
    onClose();
  };

  return (
    <>
      <Sheet open onClose={onClose} title={isNew ? 'Nouvelle habitude' : "Modifier l'habitude"}>
        <Field label="Nom">
          <input
            className="input"
            value={form.label}
            onChange={(e) => set({ label: e.target.value })}
            placeholder="Ex. Brossage de dents"
            autoFocus={isNew}
            onKeyDown={(e) => e.key === 'Enter' && save()}
          />
        </Field>
        <Field label="Précision (facultatif)">
          <input
            className="input"
            value={form.hint}
            onChange={(e) => set({ hint: e.target.value })}
            placeholder="Ex. si pas prise ce matin"
          />
        </Field>
        <div>
          <span className="label">Bloc</span>
          <Segmented value={form.block} onChange={(block) => set({ block })} options={BLOCKS} />
        </div>
        <div>
          <span className="label">Catégorie pour l'historique</span>
          <Segmented value={form.tag} onChange={(tag) => set({ tag })} options={TAGS} />
        </div>
        <div className="space-y-2 pt-1">
          {form.tag === 'treatment' && (
            <Switch
              checked={form.secondDose}
              onChange={(secondDose) => set({ secondDose })}
              label="Seconde prise"
              description="Masquée si tu règles 1 prise par jour"
            />
          )}
          <Switch
            checked={form.sport}
            onChange={(sport) => set({ sport })}
            label="Lié au sport"
            description="Masqué en Mode BTS (sauf option dans les réglages)"
          />
          {form.block === 'evening' && (
            <Switch
              checked={form.screens}
              onChange={(screens) => set({ screens })}
              label="Écrans coupés / au lit"
              description="Affiche l'heure cible calculée dans Sommeil"
            />
          )}
        </div>
        <div className="flex gap-2 pt-2">
          {!isNew && (
            <button className="btn btn-danger px-3" onClick={() => setConfirmDelete(true)} aria-label="Supprimer">
              <Trash2 size={18} />
            </button>
          )}
          <button className="btn btn-primary flex-1" onClick={save} disabled={!canSave}>
            {isNew ? 'Ajouter' : 'Enregistrer'}
          </button>
        </div>
      </Sheet>
      <ConfirmSheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          onDelete(habit.id);
          onClose();
        }}
        title="Supprimer cette habitude ?"
        message={`« ${habit.label} » sera retirée. Les jours passés ne comptent plus cette habitude dans les statistiques.`}
        confirmLabel="Supprimer"
      />
    </>
  );
}
