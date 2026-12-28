import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import Sheet, { ConfirmSheet } from '../../components/ui/Sheet.jsx';
import { Field, NumberInput, Switch } from '../../components/ui/kit.jsx';

/** Feuille d'édition d'une case. `target` = { catId, item? } (item absent = création). */
export function ItemSheet({ target, onClose, onSave, onDelete }) {
  const item = target?.item;
  const isNew = !item;
  const [form, setForm] = useState(null);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!target) return;
    const t = item?.tracker;
    setForm({
      label: item?.label ?? '',
      tracking: !!t,
      start: t?.start ?? 0,
      target: t?.target ?? null,
      current: t?.current ?? 0,
      unit: t?.unit ?? '',
    });
  }, [target, item]);

  if (!target || !form) return null;
  const set = (p) => setForm((f) => ({ ...f, ...p }));
  const trackerOk = !form.tracking || (form.start !== null && form.target !== null && form.current !== null);
  const canSave = form.label.trim() && trackerOk;

  const save = () => {
    if (!canSave) return;
    const tracker = form.tracking
      ? { start: form.start, target: form.target, current: form.current, unit: form.unit.trim() }
      : null;
    onSave(target.catId, item?.id, { label: form.label.trim(), tracker });
    onClose();
  };

  return (
    <>
      <Sheet open onClose={onClose} title={isNew ? 'Nouvelle case' : 'Modifier la case'}>
        <Field label="Intitulé">
          <input
            className="input"
            value={form.label}
            onChange={(e) => set({ label: e.target.value })}
            placeholder="Ex. 10 000 € de profit"
            autoFocus={isNew}
          />
        </Field>
        <Switch
          checked={form.tracking}
          onChange={(tracking) => set({ tracking })}
          label="Suivre un chiffre"
          description="Barre de progression + mise à jour rapide"
        />
        {form.tracking && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Départ">
              <NumberInput value={form.start} onChange={(start) => set({ start })} />
            </Field>
            <Field label="Cible">
              <NumberInput value={form.target} onChange={(t) => set({ target: t })} placeholder="0" />
            </Field>
            <Field label="Actuel">
              <NumberInput value={form.current} onChange={(current) => set({ current })} />
            </Field>
            <Field label="Unité">
              <input
                className="input"
                value={form.unit}
                onChange={(e) => set({ unit: e.target.value })}
                placeholder="€, kg…"
              />
            </Field>
          </div>
        )}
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
          onDelete(item.id);
          onClose();
        }}
        title="Supprimer cette case ?"
        message={`« ${item?.label} » sera retirée de la Kill-List.`}
        confirmLabel="Supprimer"
      />
    </>
  );
}

/** Feuille de catégorie. `target` = { cat? } */
export function CategorySheet({ target, onClose, onSave, onDelete }) {
  const cat = target?.cat;
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (target) setName(cat?.name ?? '');
  }, [target, cat]);
  if (!target) return null;

  const save = () => {
    if (!name.trim()) return;
    onSave(cat?.id, name.trim());
    onClose();
  };
  return (
    <>
      <Sheet open onClose={onClose} title={cat ? 'Modifier la catégorie' : 'Nouvelle catégorie'}>
        <Field label="Nom">
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex. Trading"
            autoFocus={!cat}
            onKeyDown={(e) => e.key === 'Enter' && save()}
          />
        </Field>
        <div className="flex gap-2 pt-2">
          {cat && (
            <button className="btn btn-danger px-3" onClick={() => setConfirm(true)} aria-label="Supprimer">
              <Trash2 size={18} />
            </button>
          )}
          <button className="btn btn-primary flex-1" onClick={save} disabled={!name.trim()}>
            {cat ? 'Enregistrer' : 'Ajouter'}
          </button>
        </div>
      </Sheet>
      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          onDelete(cat.id);
          onClose();
        }}
        title="Supprimer cette catégorie ?"
        message={`« ${cat?.name} » et ses ${cat?.items.length ?? 0} case(s) seront supprimées.`}
        confirmLabel="Supprimer"
      />
    </>
  );
}
