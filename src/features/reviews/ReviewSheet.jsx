import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import Sheet, { ConfirmSheet } from '../../components/ui/Sheet.jsx';
import { Field } from '../../components/ui/kit.jsx';

/** `target` = bilan existant, ou {} pour en créer un. */
export default function ReviewSheet({ target, onClose, onSave, onDelete }) {
  const isNew = target && !target.id;
  const [form, setForm] = useState(null);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (target) setForm({ date: '', title: '', subtitle: '', ...target });
  }, [target]);

  if (!target || !form) return null;
  const set = (p) => setForm((f) => ({ ...f, ...p }));
  const canSave = form.title.trim() && form.date;

  const save = () => {
    if (!canSave) return;
    onSave(target.id, { date: form.date, title: form.title.trim(), subtitle: form.subtitle.trim() });
    onClose();
  };

  return (
    <>
      <Sheet open onClose={onClose} title={isNew ? 'Nouveau bilan' : 'Modifier le bilan'}>
        <Field label="Date">
          <input type="date" className="input" value={form.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field label="Titre">
          <input
            className="input"
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="Ex. Bilan T1"
            autoFocus={isNew}
          />
        </Field>
        <Field label="Précision (facultatif)">
          <input
            className="input"
            value={form.subtitle}
            onChange={(e) => set({ subtitle: e.target.value })}
            placeholder="Ex. Routine plancher"
          />
        </Field>
        <div className="flex gap-2 pt-2">
          {!isNew && (
            <button className="btn btn-danger px-3" onClick={() => setConfirm(true)} aria-label="Supprimer">
              <Trash2 size={18} />
            </button>
          )}
          <button className="btn btn-primary flex-1" onClick={save} disabled={!canSave}>
            {isNew ? 'Ajouter' : 'Enregistrer'}
          </button>
        </div>
      </Sheet>
      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          onDelete(target.id);
          onClose();
        }}
        title="Supprimer ce bilan ?"
        message={`« ${target.title} » et ses notes seront supprimés.`}
        confirmLabel="Supprimer"
      />
    </>
  );
}
