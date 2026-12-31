import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Check, Pencil, Plus, RotateCcw, SlidersHorizontal, Star, Trash2 } from 'lucide-react';
import ScreenHeader from '../../components/layout/ScreenHeader.jsx';
import { ConfirmSheet } from '../../components/ui/Sheet.jsx';
import { EmptyState, Segmented } from '../../components/ui/kit.jsx';
import { diffDays, formatDayMonth, formatShortDateTime, todayKey } from '../../lib/dates.js';
import { useStore } from '../../state/StoreContext.jsx';
import TodoSheet from './TodoSheet.jsx';

function deadlineMeta(deadline, today) {
  if (!deadline) return null;
  const d = diffDays(deadline, today);
  if (d < 0) return { label: `Dépassée (${formatDayMonth(deadline)})`, cls: 'text-danger' };
  if (d === 0) return { label: "Échéance aujourd'hui", cls: 'text-amber' };
  if (d === 1) return { label: 'Échéance demain', cls: 'text-amber' };
  if (d <= 3) return { label: `Dans ${d} j (${formatDayMonth(deadline)})`, cls: 'text-amber/90' };
  return { label: `Échéance ${formatDayMonth(deadline)}`, cls: 'text-mute' };
}

function sortActiveTodos(list, mode) {
  return [...list].sort((a, b) => {
    if (mode === 'smart') {
      if (!!a.priority !== !!b.priority) return a.priority ? -1 : 1;
      if (Boolean(a.deadline) !== Boolean(b.deadline)) return a.deadline ? -1 : 1;
      if (a.deadline && b.deadline && a.deadline !== b.deadline) return a.deadline.localeCompare(b.deadline);
    }
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

export default function TodoScreen() {
  const { state, actions } = useStore();
  const today = todayKey();
  const todos = state.todos ?? [];

  const [view, setView] = useState('active'); // 'active' | 'archived'
  const [draft, setDraft] = useState('');
  const [draftPriority, setDraftPriority] = useState(false);
  const [sortMode, setSortMode] = useState('smart'); // 'smart' | 'recent'
  const [tagFilter, setTagFilter] = useState('all');
  const [sheet, setSheet] = useState(null); // null | { mode: 'new' } | { mode: 'edit', todo }
  const [confirmClear, setConfirmClear] = useState(false);

  const [completingIds, setCompletingIds] = useState({});
  const [toast, setToast] = useState(null); // { id, text }
  const timersRef = useRef({});
  const toastTimerRef = useRef(null);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const activeRaw = useMemo(() => todos.filter((t) => !t.completedAt), [todos]);
  const archived = useMemo(
    () =>
      todos
        .filter((t) => !!t.completedAt)
        .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || '')),
    [todos],
  );

  const tags = useMemo(() => {
    const set = new Set();
    for (const t of activeRaw) {
      if (t.tag) set.add(t.tag);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [activeRaw]);

  useEffect(() => {
    if (tagFilter !== 'all' && !tags.includes(tagFilter)) setTagFilter('all');
  }, [tags, tagFilter]);

  const activeList = useMemo(() => {
    const filtered = tagFilter === 'all' ? activeRaw : activeRaw.filter((t) => t.tag === tagFilter);
    return sortActiveTodos(filtered, sortMode);
  }, [activeRaw, tagFilter, sortMode]);

  const handleQuickAdd = (e) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    actions.addTodo({
      text: clean,
      priority: draftPriority,
      tag: tagFilter !== 'all' ? tagFilter : '',
    });
    setDraft('');
    setDraftPriority(false);
  };

  const handleComplete = (todo) => {
    if (completingIds[todo.id]) return;
    setCompletingIds((prev) => ({ ...prev, [todo.id]: true }));
    navigator.vibrate?.(10);

    timersRef.current[todo.id] = setTimeout(() => {
      delete timersRef.current[todo.id];
      actions.completeTodo(todo.id);
      setCompletingIds((prev) => {
        const next = { ...prev };
        delete next[todo.id];
        return next;
      });

      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ id: todo.id, text: todo.text });
      toastTimerRef.current = setTimeout(() => setToast(null), 5000);
    }, 450);
  };

  const handleUndoToast = () => {
    if (!toast) return;
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    actions.restoreTodo(toast.id);
    setToast(null);
  };

  return (
    <>
      <ScreenHeader title="To-Do" subtitle="Tâches ponctuelles, conservées jusqu'à validation" />

      <Segmented
        value={view}
        onChange={setView}
        className="mb-4"
        options={[
          { value: 'active', label: `Actives (${activeRaw.length})` },
          { value: 'archived', label: `Archivées (${archived.length})` },
        ]}
      />

      {view === 'active' ? (
        <>
          <form onSubmit={handleQuickAdd} className="card p-2.5 mb-4">
            <div className="flex items-center gap-1.5">
              <input
                className="input flex-1 h-10 bg-canvas border-line/80"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ajouter une tâche…"
                aria-label="Ajouter une tâche"
              />
              <button
                type="button"
                onClick={() => setDraftPriority((p) => !p)}
                aria-pressed={draftPriority}
                aria-label="Marquer comme prioritaire"
                title="Prioritaire"
                className={`icon-btn h-10 w-10 border shrink-0 ${
                  draftPriority ? 'border-amber/60 text-amber bg-amber/10' : 'border-line text-mute'
                }`}
              >
                <Star size={16} fill={draftPriority ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                onClick={() => setSheet({ mode: 'new' })}
                aria-label="Options de tâche"
                title="Ajouter avec détails"
                className="icon-btn h-10 w-10 border border-line shrink-0"
              >
                <SlidersHorizontal size={16} />
              </button>
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Ajouter"
                className="btn btn-primary h-10 px-3 shrink-0"
              >
                <Plus size={17} />
              </button>
            </div>
          </form>

          {activeRaw.length > 0 && (
            <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                {tags.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setTagFilter('all')}
                      className={`px-2.5 h-7 rounded-lg text-xs border transition-colors ${
                        tagFilter === 'all'
                          ? 'bg-raised border-amber/50 text-ink'
                          : 'bg-surface border-line text-mute hover:text-ink'
                      }`}
                    >
                      Tous
                    </button>
                    {tags.map((tg) => (
                      <button
                        key={tg}
                        type="button"
                        onClick={() => setTagFilter(tagFilter === tg ? 'all' : tg)}
                        className={`px-2.5 h-7 rounded-lg text-xs border transition-colors ${
                          tagFilter === tg
                            ? 'bg-amber/15 border-amber/50 text-amber'
                            : 'bg-surface border-line text-mute hover:text-ink'
                        }`}
                      >
                        {tg}
                      </button>
                    ))}
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSortMode((m) => (m === 'smart' ? 'recent' : 'smart'))}
                className="inline-flex items-center gap-1.5 text-xs text-mute hover:text-ink px-2 py-1 rounded-lg transition-colors shrink-0 ml-auto"
              >
                <ArrowUpDown size={13} />
                {sortMode === 'smart' ? 'Tri : Priorité & échéance' : 'Tri : Plus récentes'}
              </button>
            </div>
          )}

          {activeList.length === 0 ? (
            <EmptyState
              title={tagFilter !== 'all' ? `Aucune tâche dans « ${tagFilter} »` : 'Aucune tâche en attente'}
              text="Ajoute une action ponctuelle ci-dessus : elle restera ici sans limite de temps jusqu'à validation."
            />
          ) : (
            <div className="space-y-2">
              {activeList.map((t) => {
                const finishing = !!completingIds[t.id];
                const dl = deadlineMeta(t.deadline, today);
                return (
                  <div
                    key={t.id}
                    className={`card px-3.5 py-3 flex items-start gap-3 transition-all duration-[450ms] ${
                      t.priority ? 'border-amber/40' : ''
                    } ${finishing ? 'opacity-0 translate-x-2 scale-[0.98] bg-moss/15 border-moss/40' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => handleComplete(t)}
                      aria-label={`Valider ${t.text}`}
                      className={`mt-0.5 h-6 w-6 rounded-full border shrink-0 flex items-center justify-center transition-colors duration-150 ${
                        finishing
                          ? 'bg-moss border-moss text-ink'
                          : t.priority
                            ? 'border-amber/70 hover:border-amber text-transparent'
                            : 'border-mute/50 hover:border-ink text-transparent'
                      }`}
                    >
                      <Check size={14} strokeWidth={2.5} />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {t.priority && <span className="h-1.5 w-1.5 rounded-full bg-amber shrink-0" />}
                        <p className={`text-[15px] leading-snug break-words ${finishing ? 'line-through text-mute' : 'text-ink'}`}>
                          {t.text}
                        </p>
                      </div>

                      {t.note && <p className="text-xs text-mute mt-1 leading-relaxed break-words">{t.note}</p>}

                      {(t.tag || dl) && (
                        <div className="flex items-center flex-wrap gap-2 mt-1.5">
                          {t.tag && (
                            <span className="text-[11px] px-2 py-0.5 rounded-md bg-canvas border border-line text-mute">
                              {t.tag}
                            </span>
                          )}
                          {dl && <span className={`text-[11px] tabular-nums ${dl.cls}`}>{dl.label}</span>}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSheet({ mode: 'edit', todo: t })}
                      aria-label={`Modifier ${t.text}`}
                      className="icon-btn h-8 w-8 shrink-0 -mr-1"
                    >
                      <Pencil size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          {archived.length > 0 && (
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-xs text-mute tabular-nums">
                {archived.length} tâche{archived.length > 1 ? 's' : ''} validée{archived.length > 1 ? 's' : ''}
              </p>
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="btn btn-sm btn-danger"
              >
                Vider les archives
              </button>
            </div>
          )}

          {archived.length === 0 ? (
            <EmptyState
              title="Aucune archive"
              text="Les tâches validées apparaissent ici avec leur date et restent restaurables à tout moment."
            />
          ) : (
            <div className="space-y-2">
              {archived.map((t) => (
                <div key={t.id} className="card px-3.5 py-3 flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-mute line-through leading-snug break-words">{t.text}</p>
                    {t.note && <p className="text-xs text-mute/75 mt-1 break-words">{t.note}</p>}
                    <div className="flex items-center flex-wrap gap-2 mt-1.5">
                      {t.tag && (
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-canvas border border-line text-mute">
                          {t.tag}
                        </span>
                      )}
                      <span className="text-[11px] text-mute tabular-nums">
                        Fait le {formatShortDateTime(t.completedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0 -mr-1">
                    <button
                      type="button"
                      onClick={() => actions.restoreTodo(t.id)}
                      aria-label={`Restaurer ${t.text}`}
                      title="Restaurer en active"
                      className="icon-btn h-8 w-8 text-amber"
                    >
                      <RotateCcw size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => actions.deleteTodo(t.id)}
                      aria-label={`Supprimer définitivement ${t.text}`}
                      title="Supprimer définitivement"
                      className="icon-btn h-8 w-8 hover:text-danger"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 md:left-[calc(50%+7.5rem)] bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 z-40 w-[calc(100%-2rem)] max-w-sm bg-raised border border-amber/40 rounded-xl px-4 py-2.5 shadow-xl flex items-center justify-between gap-3 animate-fade"
        >
          <p className="text-xs text-ink truncate">
            Tâche archivée · <span className="text-mute">{toast.text}</span>
          </p>
          <button
            type="button"
            onClick={handleUndoToast}
            className="text-xs font-medium text-amber hover:underline shrink-0"
          >
            Annuler
          </button>
        </div>
      )}

      <TodoSheet
        open={Boolean(sheet)}
        todo={sheet?.mode === 'edit' ? sheet.todo : null}
        initialText={sheet?.mode === 'new' ? draft : ''}
        onClose={() => setSheet(null)}
        onSave={(data) => {
          if (sheet?.mode === 'edit') {
            actions.updateTodo(sheet.todo.id, data);
          } else {
            actions.addTodo(data);
            setDraft('');
            setDraftPriority(false);
          }
        }}
        onDelete={(id) => actions.deleteTodo(id)}
      />

      <ConfirmSheet
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => actions.clearArchivedTodos()}
        title="Vider les archives ?"
        message={`Les ${archived.length} tâches archivées seront supprimées définitivement.`}
        confirmLabel="Tout vider"
      />
    </>
  );
}
