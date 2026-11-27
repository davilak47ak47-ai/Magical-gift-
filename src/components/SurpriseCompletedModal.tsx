import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Heart, Sparkles, X } from 'lucide-react';
import { BotanicalRose, GoldenHeartCrest } from './LuxuryIcons';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onOpenResponseEditor: () => void;
  creatorName?: string;
  recipientName?: string;
  hasSentResponse?: boolean;
}

export const SurpriseCompletedModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onOpenResponseEditor,
  creatorName,
  recipientName,
  hasSentResponse = false,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="surprise-completed-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 16 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-label="Surprise Completed"
            className="vellum-card relative w-full max-w-xl overflow-hidden rounded-3xl border-2 border-[var(--t-gold)] bg-[var(--t-bg)] px-6 py-10 text-center text-[var(--t-text)] shadow-2xl sm:px-10"
          >
            {/* Floating celebratory sparkles & petals */}
            {[
              { left: '8%', top: '14%', emoji: '✨', delay: 0 },
              { left: '88%', top: '16%', emoji: '💖', delay: 0.4 },
              { left: '12%', top: '82%', emoji: '🌸', delay: 0.8 },
              { left: '86%', top: '80%', emoji: '🎉', delay: 0.2 },
            ].map((item, idx) => (
              <motion.span
                key={idx}
                aria-hidden="true"
                animate={{ y: [0, -8, 0], rotate: [-8, 8, -8], scale: [0.95, 1.15, 0.95] }}
                transition={{ duration: 3.2, delay: item.delay, repeat: Infinity }}
                style={{ left: item.left, top: item.top }}
                className="pointer-events-none absolute text-xl select-none"
              >
                {item.emoji}
              </motion.span>
            ))}

            <button
              type="button"
              onClick={onClose}
              aria-label="Back to gift"
              className="absolute left-4 top-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close completion screen"
              className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto flex items-center justify-center gap-3">
              <motion.div
                animate={{ rotate: [-6, 6, -6] }}
                transition={{ duration: 4.5, repeat: Infinity }}
              >
                <BotanicalRose className="h-10 w-10" />
              </motion.div>
              <motion.div
                animate={{ scale: [1, 1.08, 1] }}
                transition={{ duration: 2.6, repeat: Infinity }}
              >
                <GoldenHeartCrest className="h-20 w-20" />
              </motion.div>
              <motion.div
                animate={{ rotate: [6, -6, 6] }}
                transition={{ duration: 4.8, repeat: Infinity }}
              >
                <BotanicalRose className="h-10 w-10" />
              </motion.div>
            </div>

            {(recipientName || creatorName) && (
              <p className="mt-4 text-xs font-medium tracking-[0.18em] uppercase text-[var(--t-secondary)]">
                {recipientName ? `For ${recipientName}` : 'Keepsake Complete'}
                {recipientName && creatorName ? ' · ' : ''}
                {creatorName ? `Crafted by ${creatorName}` : ''}
              </p>
            )}

            <h2 className="mt-2 font-serif text-3xl font-semibold text-[var(--t-accent)] sm:text-4xl">
              🎉 Surprise Completed!
            </h2>

            <p className="mt-4 font-serif text-xl italic text-[var(--t-text)]">
              Did you enjoy this little surprise?
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--t-text-muted)]">
              Now it&apos;s your turn to send something special!
            </p>

            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onOpenResponseEditor}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--t-gold)] bg-[var(--t-accent)] px-7 py-3.5 text-sm font-semibold text-[var(--t-accent-contrast)] shadow-lg transition hover:scale-[1.02] hover:opacity-95 sm:w-auto"
              >
                <Sparkles className="h-4 w-4 text-[var(--t-gold)]" />
                <span>
                  {hasSentResponse ? 'View or Edit Your Response ❤️' : 'Send Your Response ❤️'}
                </span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-3 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)] sm:w-auto"
              >
                <Heart className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                <span>Keep Exploring</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
