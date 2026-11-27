import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, ArrowLeft, X } from 'lucide-react';

interface Props {
  isOpen?: boolean;
  open?: boolean;
  title?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirmDiscard?: () => void;
  onConfirm?: () => void;
  onCancelKeepEditing?: () => void;
  onCancel?: () => void;
}

export const ConfirmCloseDialog: React.FC<Props> = ({
  isOpen,
  open,
  title = 'Discard Unsaved Changes?',
  message = 'You have unsaved work in this screen. If you close or go back now, those unsaved changes will be lost.',
  confirmLabel = 'Discard & Close',
  cancelLabel = 'Keep Editing',
  onConfirmDiscard,
  onConfirm,
  onCancelKeepEditing,
  onCancel,
}) => {
  const visible = Boolean(isOpen ?? open);
  const handleConfirm = onConfirmDiscard ?? onConfirm ?? (() => {});
  const handleCancel = onCancelKeepEditing ?? onCancel ?? (() => {});

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [visible, handleCancel]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="confirm-close-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-close-title"
          aria-describedby="confirm-close-desc"
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCancel();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.16 }}
            className="w-full max-w-md rounded-3xl border border-[var(--t-gold)]/70 bg-[var(--t-surface)] p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-amber-300 bg-amber-50 text-amber-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3
                    id="confirm-close-title"
                    className="font-serif text-lg font-semibold text-[var(--t-accent)]"
                  >
                    {title}
                  </h3>
                  <p id="confirm-close-desc" className="mt-1 text-xs leading-relaxed text-[var(--t-text-muted)]">
                    {message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancel}
                aria-label="Keep editing"
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border border-[var(--t-border)] text-[var(--t-text-muted)] hover:text-[var(--t-accent)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-4 py-2 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{cancelLabel}</span>
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700"
              >
                <X className="h-3.5 w-3.5" />
                <span>{confirmLabel}</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
