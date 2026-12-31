import { useEffect, useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import Sheet, { ConfirmSheet } from '../../components/ui/Sheet.jsx';
import { Field, Segmented, Switch } from '../../components/ui/kit.jsx';
import { todayKey } from '../../lib/dates.js';
import { habitLinkGroup } from '../../lib/stats.js';

const BLOCKS = [
  { value: 'morning', label: 'Matin' },
  { value: 'evening', label: 'Soir' },
  { value: 'bonus', label: 'Bonus' },
];
const BLOCK_NAME = { morning: 'Matin', evening: 'Soir', bonus: 'Bonus' };

const FREQUENCIES = [
  { value: 'daily', label: 'Quotidienne' },
  { value: 'weekly', label: 'Hebdo' },
  { value: 'interval', label: 'Tous les N j' },
];

const REPEAT_MODES = [
  { value: 'fixed', label: 'Calendrier fixe' },
  { value: 'after_completion', label: 'Après validation' },
];

/** `habit` = habitude existante, ou { block } pour une nouvelle. */
export default function HabitSheet({ habit, habits = [], trackTreatment, onClose, onSave, onDelete }) {
  const isNew = habit && !habit.id;
  const [form, setForm] = useState(null);
  const [partnerId, setPartnerId] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!habit) return;
    setForm({
      label: '',
      hint: '',
      tag: null,
      linkGroup: '',
      pauseable: false,
      secondDose: false,
      screens: false,
      frequency: 'daily',
      weeklyTarget: 3,
      intervalDays: 2,
      repeatMode: 'fixed',
      ...habit,
      allowOverTarget: habit.allowOverTarget !== false,
      anchorDate: habit.anchorDate || todayKey(),
    });
    const group = habitLinkGroup(habit);
    const partner = group ? habits.find((x) => x.id !== habit.id && habitLinkGroup(x) === group) : null;
    setPartnerId(partner?.id ?? '');
  }, [habit, habits]);

  if (!habit || !form) return null;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const canSave = form.label.trim().length > 0;
  const freq = form.frequency || 'daily';

  const showTreatmentTag = trackTreatment || form.tag === 'treatment';
  const tags = [
    { value: null, label: 'Aucune' },
    ...(showTreatmentTag ? [{ value: 'treatment', label: 'Traitement' }] : []),
    { value: 'hygiene', label: 'Hygiène' },
  ];

  // Habitudes éligibles pour être liées (autre bloc du plancher)
  const linkCandidates =
    freq === 'weekly' || form.block === 'bonus'
      ? []
      : habits.filter(
          (x) =>
            x.id !== habit.id &&
            (x.frequency || 'daily') !== 'weekly' &&
            x.block !== 'bonus' &&
            x.block !== form.block,
        );

  const save = () => {
    if (!canSave) return;
    const { id, sport: _legacySport, ...rest } = form;
    const payload = {
      ...rest,
      frequency: freq,
      weeklyTarget: Math.min(7, Math.max(1, Number(form.weeklyTarget) || 3)),
      allowOverTarget: form.allowOverTarget !== false,
      intervalDays: Math.min(365, Math.max(2, Number(form.intervalDays) || 2)),
      repeatMode: form.repeatMode === 'after_completion' ? 'after_completion' : 'fixed',
      anchorDate: form.anchorDate || todayKey(),
      label: form.label.trim(),
      hint: form.hint.trim(),
      ...(freq === 'weekly' ? { block: 'bonus', secondDose: false, screens: false, linkGroup: '' } : {}),
    };
    onSave(id, payload, linkCandidates.length ? partnerId : undefined);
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
            placeholder="Ex. facultatif le week-end"
          />
        </Field>

        <div>
          <span className="label">Fréquence</span>
          <Segmented
            value={freq}
            onChange={(frequency) => set({ frequency })}
            options={FREQUENCIES}
          />
        </div>

        {freq === 'weekly' && (
          <div className="rounded-xl bg-canvas border border-line p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm text-ink">Objectif par semaine</p>
                <p className="text-xs text-mute">Évalué du lundi au dimanche, hors score du jour</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  className="icon-btn border border-line"
                  onClick={() => set({ weeklyTarget: Math.max(1, (form.weeklyTarget || 3) - 1) })}
                  aria-label="Moins 1 par semaine"
                >
                  <Minus size={15} />
                </button>
                <span className="w-12 text-center tabular-nums text-sm font-medium">
                  {form.weeklyTarget}/7
                </span>
                <button
                  type="button"
                  className="icon-btn border border-line"
                  onClick={() => set({ weeklyTarget: Math.min(7, (form.weeklyTarget || 3) + 1) })}
                  aria-label="Plus 1 par semaine"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-line">
              <span className="label">Dépassement du quota</span>
              <Segmented
                value={form.allowOverTarget !== false}
                onChange={(allowOverTarget) => set({ allowOverTarget })}
                options={[
                  { value: true, label: 'Autorisé (min.)' },
                  { value: false, label: 'Plafonné (max.)' },
                ]}
              />
              <p className="text-[11px] text-mute mt-1.5 leading-relaxed">
                {form.allowOverTarget !== false
                  ? `Objectif minimum : tu pourras continuer à cocher d'autres jours au-delà de ${form.weeklyTarget}/sem.`
                  : `Plafond strict : ajout bloqué une fois ${form.weeklyTarget}/${form.weeklyTarget} atteint (décocher reste possible).`}
              </p>
            </div>
          </div>
        )}

        {freq === 'interval' && (
          <div className="rounded-xl bg-canvas border border-line p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm text-ink">Intervalle</p>
                <p className="text-xs text-mute">Masquée les autres jours (sans pénalité)</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  className="icon-btn border border-line"
                  onClick={() => set({ intervalDays: Math.max(2, (form.intervalDays || 2) - 1) })}
                  aria-label="Diminuer l'intervalle"
                >
                  <Minus size={15} />
                </button>
                <input
                  type="number"
                  min={2}
                  max={365}
                  value={form.intervalDays}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (!Number.isNaN(n)) set({ intervalDays: Math.min(365, Math.max(2, n)) });
                  }}
                  aria-label="Nombre de jours"
                  className="w-12 h-9 rounded-lg bg-surface border border-line text-center text-sm tabular-nums"
                />
                <button
                  type="button"
                  className="icon-btn border border-line"
                  onClick={() => set({ intervalDays: Math.min(365, (form.intervalDays || 2) + 1) })}
                  aria-label="Augmenter l'intervalle"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>

            <div>
              <span className="label">Calcul de la répétition</span>
              <Segmented
                value={form.repeatMode || 'fixed'}
                onChange={(repeatMode) => set({ repeatMode })}
                options={REPEAT_MODES}
              />
              <p className="text-[11px] text-mute mt-1.5">
                {form.repeatMode === 'after_completion'
                  ? `Repousse la prochaine échéance à J+${form.intervalDays} après chaque case cochée.`
                  : `Due exactement tous les ${form.intervalDays} jours à partir de la date de référence.`}
              </p>
            </div>

            <Field label="Date de référence">
              <input
                type="date"
                className="input tabular-nums"
                value={form.anchorDate}
                onChange={(e) => set({ anchorDate: e.target.value || todayKey() })}
              />
            </Field>
          </div>
        )}

        {freq !== 'weekly' && (
          <div>
            <span className="label">Bloc</span>
            <Segmented value={form.block} onChange={(block) => set({ block })} options={BLOCKS} />
          </div>
        )}

        <div>
          <span className="label">Catégorie pour l'historique</span>
          <Segmented value={form.tag} onChange={(tag) => set({ tag })} options={tags} />
        </div>
        {linkCandidates.length > 0 && (
          <Field label="Liée à une autre habitude (1 seule / jour)">
            <select
              className="input"
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
            >
              <option value="">Aucune</option>
              {linkCandidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} ({BLOCK_NAME[c.block]})
                </option>
              ))}
            </select>
          </Field>
        )}
        <div className="space-y-2 pt-1">
          {freq !== 'weekly' && form.tag === 'treatment' && (
            <Switch
              checked={form.secondDose}
              onChange={(secondDose) => set({ secondDose })}
              label="Seconde prise"
              description="Masquée si tu règles 1 prise par jour"
            />
          )}
          <Switch
            checked={form.pauseable}
            onChange={(pauseable) => set({ pauseable })}
            label="Masquer en période allégée"
            description="Mise en pause automatiquement sur la période choisie dans Réglages"
          />
          {freq !== 'weekly' && form.block === 'evening' && (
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
