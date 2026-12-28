import { useEffect } from 'react';
import { X } from 'lucide-react';

/** Feuille modale : bas d'Ã©cran sur mobile, centrÃ©e sur desktop. */
export default function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 bg-black/65 animate-fade" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full md:max-w-md bg-surface border border-line rounded-t-3xl md:rounded-3xl max-h-[92dvh] overflow-y-auto animate-sheet pb-[env(safe-area-inset-bottom)]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 pt-4 pb-2 bg-surface">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          <button className="icon-btn -mr-2" onClick={onClose} aria-label="Fermer">
            <X size={19} />
          </button>
        </div>
        <div className="px-5 pb-5 pt-2 space-y-4">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmSheet({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirmer', danger = true }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="text-sm text-mute leading-relaxed">{message}</p>
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button className="btn" onClick={onClose}>
          Annuler
        </button>
        <button
          className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}

