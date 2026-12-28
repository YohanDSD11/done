import { useState } from 'react';
import { Check, ChevronDown, Pencil } from 'lucide-react';
import { useStore } from '../../state/StoreContext.jsx';
import ScreenHeader from '../../components/layout/ScreenHeader.jsx';
import { AddButton, EditControls, EmptyState, ProgressBar, Segmented } from '../../components/ui/kit.jsx';
import { useNav } from '../../state/NavContext.jsx';
import ItemRow from './ItemRow.jsx';
import { CategorySheet, ItemSheet } from './Sheets.jsx';

const FILTERS = [
  { value: 'all', label: 'Toutes' },
  { value: 'todo', label: 'À faire' },
  { value: 'done', label: 'Faites' },
];

export default function KillListScreen() {
  const { state, actions } = useStore();
  const { setTab } = useNav();
  const [editing, setEditing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [collapsed, setCollapsed] = useState({});
  const [itemTarget, setItemTarget] = useState(null);
  const [catTarget, setCatTarget] = useState(null);

  const cats = state.killlist;
  const total = cats.reduce((n, c) => n + c.items.length, 0);
  const done = cats.reduce((n, c) => n + c.items.filter((i) => i.done).length, 0);

  const saveItem = (catId, itemId, data) =>
    itemId ? actions.updateItem(itemId, data) : actions.addItem(catId, data);
  const saveCat = (id, name) => (id ? actions.renameCategory(id, name) : actions.addCategory(name));
  const toggleCollapse = (id) => setCollapsed((c) => ({ ...c, [id]: !c[id] }));

  return (
    <>
      <ScreenHeader
        title="Kill-List"
        actions={
          <button
            className={`icon-btn ${editing ? 'text-amber bg-raised' : ''}`}
            onClick={() => setEditing((e) => !e)}
            aria-label={editing ? 'Terminer la modification' : 'Modifier la Kill-List'}
          >
            {editing ? <Check size={19} /> : <Pencil size={18} />}
          </button>
        }
      />

      <div className="card p-4 mb-4">
        <p className="text-sm text-mute leading-relaxed">
          Règle binaire : à l'échéance fixée, la case est cochée ou elle ne l'est pas.
        </p>
        {total > 0 && (
          <div className="mt-3.5 flex items-center gap-3">
            <ProgressBar value={total ? done / total : 0} />
            <span className="text-sm tabular-nums shrink-0">
              <span className="font-semibold">{done}</span>
              <span className="text-mute"> / {total}</span>
            </span>
          </div>
        )}
      </div>

      {total > 0 && !editing && (
        <div className="mb-5">
          <Segmented value={filter} onChange={setFilter} options={FILTERS} />
        </div>
      )}

      {cats.length === 0 && !editing && (
        <EmptyState
          title="Ta Kill-List est vide"
          text="Crée tes catégories et tes cases (avec un chiffre à suivre si besoin), ou importe une sauvegarde depuis les Réglages."
        >
          <button className="btn btn-primary" onClick={() => setEditing(true)}>
            Créer une catégorie
          </button>
          <button className="btn" onClick={() => setTab('settings')}>
            Importer une sauvegarde
          </button>
        </EmptyState>
      )}

      <div className="space-y-5">
        {cats.map((cat, ci) => {
          const cDone = cat.items.filter((i) => i.done).length;
          const visibleItems = editing
            ? cat.items
            : cat.items.filter((i) => (filter === 'todo' ? !i.done : filter === 'done' ? i.done : true));
          if (!editing && filter !== 'all' && visibleItems.length === 0) return null;
          const isCollapsed = !editing && !!collapsed[cat.id];

          return (
            <section key={cat.id} className="card overflow-hidden">
              <div className="flex items-center gap-2 px-4 h-12 border-b border-line">
                <button
                  type="button"
                  onClick={() => !editing && toggleCollapse(cat.id)}
                  aria-expanded={!isCollapsed}
                  className={`flex items-center gap-2 min-w-0 flex-1 text-left ${editing ? 'cursor-default' : ''}`}
                >
                  {!editing && (
                    <ChevronDown
                      size={16}
                      className={`shrink-0 text-mute transition-transform duration-200 ${isCollapsed ? '-rotate-90' : ''}`}
                    />
                  )}
                  <h2 className="font-medium truncate min-w-0">{cat.name}</h2>
                  <span className="text-xs text-mute tabular-nums shrink-0">
                    {cDone}/{cat.items.length}
                  </span>
                </button>
                {editing && (
                  <div className="ml-auto -mr-2">
                    <EditControls
                      onEdit={() => setCatTarget({ cat })}
                      onUp={() => actions.moveCategory(cat.id, -1)}
                      onDown={() => actions.moveCategory(cat.id, 1)}
                      canUp={ci > 0}
                      canDown={ci < cats.length - 1}
                    />
                  </div>
                )}
              </div>
              {!isCollapsed && (
                <>
                  <div className="divide-y divide-line">
                    {visibleItems.map((item, ii) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        editing={editing}
                        actions={actions}
                        onEdit={() => setItemTarget({ catId: cat.id, item })}
                        canUp={ii > 0}
                        canDown={ii < visibleItems.length - 1}
                      />
                    ))}
                    {cat.items.length === 0 && !editing && (
                      <p className="px-4 py-4 text-sm text-mute">Aucune case dans cette catégorie.</p>
                    )}
                  </div>
                  {editing && (
                    <div className="p-3 border-t border-line">
                      <AddButton onClick={() => setItemTarget({ catId: cat.id })}>Ajouter une case</AddButton>
                    </div>
                  )}
                </>
              )}
            </section>
          );
        })}
        {editing && <AddButton onClick={() => setCatTarget({})}>Ajouter une catégorie</AddButton>}
      </div>

      <ItemSheet
        target={itemTarget}
        onClose={() => setItemTarget(null)}
        onSave={saveItem}
        onDelete={actions.deleteItem}
      />
      <CategorySheet
        target={catTarget}
        onClose={() => setCatTarget(null)}
        onSave={saveCat}
        onDelete={actions.deleteCategory}
      />
    </>
  );
}
