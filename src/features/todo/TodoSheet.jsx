import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import Sheet, { ConfirmSheet } from '../../components/ui/Sheet.jsx';
import { AutoTextarea, Field, Switch } from '../../components/ui/kit.jsx';

const TAG_SUGGESTIONS = ['Perso', 'Admin', 'Finances', 'Auto/Moto', 'Pro'];

export default function TodoSheet({ open, todo, initialText = '', onClose, onSave, onDelete }) {
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [tag, setTag] = useState('');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (todo) {
      setText(todo.text ?? '');
      setNote(todo.note ?? '');
      setTag(todo.tag ?? '');
      setDeadline(todo.deadline ?? '');
      setPriority(!!todo.priority);
    } else {
      setText(initialText);
      setNote('');
      setTag('');
      setDeadline('');
      setPriority(false);
    }
    setConfirmDel(false);
  }, [open, todo, initialText]);

  const submit = (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    onSave({
      text: clean,
      note: note.trim(),
      tag: tag.trim(),
      deadline: deadline || '',
      priority,
    });
    onClose();
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title={todo ? 'Modifier la tâche' : 'Nouvelle tâche'}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Tâche">
            <input
              className="input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ex. Renouveler la carte grise"
              autoFocus
            />
          </Field>

          <Field label="Note courte (optionnel)">
            <AutoTextarea
              value={note}
              onChange={setNote}
              placeholder="Détail, référence, lien…"
              minRows={2}
            />
          </Field>

          <Field label="Tag / catégorie (optionnel)">
            <input
              className="input"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="Ex. Perso, Admin, Finances…"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {TAG_SUGGESTIONS.map((s) => {
                const active = tag.trim().toLowerCase() === s.toLowerCase();
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setTag(active ? '' : s)}
                    className={`px-2.5 h-7 rounded-lg text-xs border transition-colors duration-150 ${
                      active
                        ? 'bg-amber/15 border-amber/50 text-amber'
                        : 'bg-canvas border-line text-mute hover:text-ink'
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="Échéance optionnelle">
            <div className="flex items-center gap-2">
              <input
                type="date"
                className="input tabular-nums flex-1"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
              {deadline && (
                <button
                  type="button"
                  className="icon-btn border border-line h-11 w-11 shrink-0"
                  onClick={() => setDeadline('')}
                  aria-label="Effacer l'échéance"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </Field>

          <div className="pt-1 border-t border-line">
            <Switch
              checked={priority}
              onChange={setPriority}
              label="Tâche prioritaire"
              description="Mise en avant ambre et remontée en tête de liste."
            />
          </div>

          <div className="flex gap-2 pt-2">
            {todo && onDelete && (
              <button
                type="button"
                className="btn btn-danger px-3.5"
                onClick={() => setConfirmDel(true)}
                aria-label="Supprimer la tâche"
              >
                <Trash2 size={16} />
              </button>
            )}
            <button type="submit" className="btn btn-primary flex-1" disabled={!text.trim()}>
              {todo ? 'Enregistrer' : 'Ajouter'}
            </button>
          </div>
        </form>
      </Sheet>

      <ConfirmSheet
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        onConfirm={() => {
          onDelete?.(todo.id);
          onClose();
        }}
        title="Supprimer cette tâche ?"
        message={`« ${todo?.text ?? ''} » sera supprimée définitivement.`}
        confirmLabel="Supprimer"
      />
    </>
  );
}
