import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Archive, ArrowLeft, Plus, X } from 'lucide-react';
import type { MagicalEffectType, SectionId } from '../types/gift';
import { ConfirmCloseDialog } from './ConfirmCloseDialog';
import { SectionCustomIcon } from './LuxuryIcons';

interface Props {
  section: Exclude<SectionId, 'home'>;
  title: string;
  subtitle: string;
  onClose: () => void;
  onBack?: () => void;
  hasUnsavedChanges?: boolean;
  unsavedMessage?: string;
  onQuickAdd?: () => void;
  quickAddLabel?: string;
  onOpenBackup?: () => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  children: React.ReactNode;
}

function getUniqueTransition(section: Exclude<SectionId, 'home'>) {
  switch (section) {
    case 'messages':
      return {
        initial: { opacity: 0, y: 18, scale: 0.97 },
        animate: { opacity: 1, y: 0, scale: 1 },
        transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'funny-corner':
      return {
        initial: { opacity: 0, rotate: -1.5, scale: 0.96 },
        animate: { opacity: 1, rotate: 0, scale: 1 },
        transition: { duration: 0.28, type: 'spring' as const, stiffness: 260, damping: 22 },
      };
    case 'jokes':
      return {
        initial: { opacity: 0, scale: 0.94, y: 10 },
        animate: { opacity: 1, scale: 1, y: 0 },
        transition: { duration: 0.26, type: 'spring' as const, stiffness: 280, damping: 22 },
      };
    case 'video-gallery':
      return {
        initial: { opacity: 0, scaleX: 0.96, y: 8 },
        animate: { opacity: 1, scaleX: 1, y: 0 },
        transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'music-room':
      return {
        initial: { opacity: 0, x: -18, scale: 0.98 },
        animate: { opacity: 1, x: 0, scale: 1 },
        transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'gifts':
      return {
        initial: { opacity: 0, y: 20, scale: 0.95 },
        animate: { opacity: 1, y: 0, scale: 1 },
        transition: { duration: 0.3, type: 'spring' as const, stiffness: 240, damping: 22 },
      };
    case 'secret-letters':
      return {
        initial: { opacity: 0, rotateX: 10, y: 14 },
        animate: { opacity: 1, rotateX: 0, y: 0 },
        transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'personal-notes':
      return {
        initial: { opacity: 0, x: 18, rotate: 1 },
        animate: { opacity: 1, x: 0, rotate: 0 },
        transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'chat':
      return {
        initial: { opacity: 0, y: 14, scale: 0.97 },
        animate: { opacity: 1, y: 0, scale: 1 },
        transition: { duration: 0.26, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'final-surprise':
      return {
        initial: { opacity: 0, scale: 0.93 },
        animate: { opacity: 1, scale: 1 },
        transition: { duration: 0.32, ease: [0.16, 1, 0.3, 1] as const },
      };
  }
}

export const SectionFrame: React.FC<Props> = ({
  section,
  title,
  subtitle,
  onClose,
  onBack,
  hasUnsavedChanges = false,
  unsavedMessage,
  onQuickAdd,
  quickAddLabel = 'Add Content',
  onOpenBackup,
  triggerEffect,
  children,
}) => {
  const anim = getUniqueTransition(section);
  const [pendingExitAction, setPendingExitAction] = useState<'back' | 'close' | null>(null);

  const handleRequestExit = (kind: 'back' | 'close') => {
    if (hasUnsavedChanges) {
      setPendingExitAction(kind);
      return;
    }
    if (kind === 'back') {
      (onBack ?? onClose)();
    } else {
      onClose();
    }
  };

  return (
    <motion.section
      key={section}
      data-testid={`section-${section}`}
      initial={anim.initial}
      animate={anim.animate}
      transition={anim.transition}
      className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10"
    >
      <div className="vellum-card rounded-3xl p-5 sm:p-10">
        {/* Sticky Mobile-Friendly Navigation Row: Back + Title + Quick Add + Close (X) */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--t-border)] pb-5">
          <div className="flex items-start gap-3 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={() => handleRequestExit('back')}
              aria-label={`Back from ${title}`}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 text-xs font-semibold text-[var(--t-accent)] shadow-2xs transition hover:border-[var(--t-gold)] focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>

            <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] shadow-xs sm:flex">
              <SectionCustomIcon section={section} className="h-6 w-6 text-[var(--t-secondary)]" />
            </div>

            <div className="min-w-0">
              <h1 className="font-serif text-2xl font-semibold text-[var(--t-accent)] sm:text-4xl">
                {title}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[var(--t-text-muted)]">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onQuickAdd && (
              <button
                type="button"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  triggerEffect(
                    'sparkles',
                    (rect.left / window.innerWidth) * 100,
                    (rect.top / window.innerHeight) * 100,
                  );
                  onQuickAdd();
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-medium text-[var(--t-accent-contrast)] shadow-xs transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{quickAddLabel}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleRequestExit('close')}
              aria-label={`Close ${title} and return home`}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent)] transition hover:border-[var(--t-gold)] focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
            >
              <X className="h-4 w-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        <div className="mt-7">{children}</div>

        {/* Bottom Action Footer: Back, Backup & Close */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--t-border)] pt-6">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleRequestExit('back')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2 text-xs font-semibold text-[var(--t-accent)] transition hover:border-[var(--t-gold)]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            {onOpenBackup && (
              <button
                type="button"
                onClick={onOpenBackup}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2 text-xs font-medium text-[var(--t-accent)] transition hover:border-[var(--t-gold)]"
              >
                <Archive className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                <span>Backup</span>
              </button>
            )}
          </div>
          <button
            type="button"
            data-testid="section-bottom-close"
            onClick={() => handleRequestExit('close')}
            aria-label={`Close ${title} and return`}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-6 py-2.5 text-sm font-medium text-[var(--t-accent)] shadow-xs transition hover:border-[var(--t-gold)] focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>
      </div>

      <ConfirmCloseDialog
        isOpen={pendingExitAction !== null}
        message={unsavedMessage}
        onCancelKeepEditing={() => setPendingExitAction(null)}
        onConfirmDiscard={() => {
          const act = pendingExitAction;
          setPendingExitAction(null);
          if (act === 'back') {
            (onBack ?? onClose)();
          } else {
            onClose();
          }
        }}
      />
    </motion.section>
  );
};
