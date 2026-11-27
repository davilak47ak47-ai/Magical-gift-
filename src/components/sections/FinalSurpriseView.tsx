import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Pencil, Sparkles, X } from 'lucide-react';
import type { FinalSurpriseSettings, MagicalEffectType } from '../../types/gift';
import { ConfirmCloseDialog } from '../ConfirmCloseDialog';
import { BotanicalRose, GoldenHeartCrest } from '../LuxuryIcons';
import { SectionFrame } from '../SectionFrame';

interface Props {
  finalSurprise: FinalSurpriseSettings;
  onUpdateFinalSurprise: (next: FinalSurpriseSettings) => void;
  onClose: () => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  onGiftRevealSound: () => void;
  readOnly?: boolean;
  onSurpriseCompleted?: () => void;
  hasSentResponse?: boolean;
}

export const FinalSurpriseView: React.FC<Props> = ({
  finalSurprise,
  onUpdateFinalSurprise,
  onClose,
  triggerEffect,
  onGiftRevealSound,
  readOnly = false,
  onSurpriseCompleted,
  hasSentResponse = false,
}) => {
  const [boxOpened, setBoxOpened] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [headline, setHeadline] = useState(finalSurprise.headline);
  const [message, setMessage] = useState(finalSurprise.message);
  const [confirmCancelEdit, setConfirmCancelEdit] = useState(false);

  const hasUnsavedFinaleDraft = Boolean(
    isEditing && (headline !== finalSurprise.headline || message !== finalSurprise.message),
  );

  const handleRevealFinale = () => {
    setBoxOpened(true);
    onGiftRevealSound();
    triggerEffect('light', 50, 50);
    triggerEffect('fireworks', 30, 35);
    triggerEffect('fireworks', 70, 35);
    triggerEffect('hearts', 50, 55);
    triggerEffect('petals', 50, 10);
    if (readOnly && onSurpriseCompleted) {
      window.setTimeout(() => {
        onSurpriseCompleted();
      }, 1500);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateFinalSurprise({
      headline: headline.trim() || 'The Final Surprise',
      message: message.trim(),
    });
    setIsEditing(false);
    triggerEffect('sparkles', 50, 45);
  };

  return (
    <SectionFrame
      section="final-surprise"
      title={finalSurprise.headline}
      subtitle="Golden heart, animated roses, floating lights, and your editable final message."
      onClose={onClose}
      hasUnsavedChanges={hasUnsavedFinaleDraft}
      unsavedMessage="You edited the final surprise message without saving. Leave and discard edits?"
      triggerEffect={triggerEffect}
    >
      <div className="vellum-card relative overflow-hidden rounded-3xl px-6 py-12 text-center sm:px-12">
        {/* Floating Stars & Lights */}
        {[
          { left: '10%', top: '16%', delay: 0 },
          { left: '88%', top: '18%', delay: 0.6 },
          { left: '16%', top: '76%', delay: 0.9 },
          { left: '84%', top: '74%', delay: 0.3 },
        ].map((star, idx) => (
          <motion.div
            key={idx}
            animate={{ opacity: [0.3, 1, 0.3], scale: [0.85, 1.25, 0.85] }}
            transition={{ duration: 2.8, delay: star.delay, repeat: Infinity }}
            style={{ left: star.left, top: star.top }}
            className="pointer-events-none absolute text-[var(--t-gold)]"
            aria-hidden="true"
          >
            <Sparkles className="h-5 w-5" />
          </motion.div>
        ))}

        {/* Golden Heart & Animated Roses */}
        <div className="relative mx-auto flex max-w-md items-center justify-center gap-4">
          <motion.div
            animate={{ rotate: [-6, 6, -6], y: [0, -6, 0] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
          >
            <BotanicalRose className="h-14 w-14 sm:h-16 sm:w-16" />
          </motion.div>

          <motion.div
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
            className="relative"
          >
            <div
              className="pointer-events-none absolute -inset-4 rounded-full bg-[var(--t-gold)]/25 blur-xl"
              aria-hidden="true"
            />
            <GoldenHeartCrest className="relative h-28 w-28 sm:h-32 sm:w-32" />
          </motion.div>

          <motion.div
            animate={{ rotate: [6, -6, 6], y: [0, -6, 0] }}
            transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
          >
            <BotanicalRose className="h-14 w-14 sm:h-16 sm:w-16" />
          </motion.div>
        </div>

        {/* Grand Finale Gift Box */}
        <div className="mt-8 flex flex-col items-center">
          {!boxOpened ? (
            <button
              type="button"
              onClick={handleRevealFinale}
              className="group flex flex-col items-center focus-visible:outline-2 focus-visible:outline-[var(--t-gold)]"
            >
              <div className="relative flex flex-col items-center transition-transform duration-300 group-hover:scale-105">
                <div className="relative -mb-1.5 flex items-center justify-center">
                  <div className="h-6 w-8 -rotate-12 rounded-full border-2 border-[#D8B878] bg-[#FFF9F2]" />
                  <div className="z-10 -mx-2 h-5 w-5 rounded-full border border-[#FFF9F2] bg-[#D8B878]" />
                  <div className="h-6 w-8 rotate-12 rounded-full border-2 border-[#D8B878] bg-[#FFF9F2]" />
                </div>
                <div className="flex h-9 w-44 items-center justify-center rounded-xl border border-[#D8B878] bg-gradient-to-b from-[#7A4B5C] to-[#653B4A] shadow">
                  <div className="h-full w-6 bg-gradient-to-r from-[#D8B878] via-[#F4E0AE] to-[#D8B878]" />
                </div>
                <div className="relative -mt-0.5 flex h-28 w-40 items-center justify-center overflow-hidden rounded-b-2xl border border-t-0 border-[#D8B878] bg-gradient-to-b from-[#653B4A] to-[#46353B] shadow-xl">
                  <div className="h-full w-6 bg-gradient-to-r from-[#D8B878] via-[#F4E0AE] to-[#D8B878]" />
                  <div className="absolute inset-x-0 top-1/2 h-5 -translate-y-1/2 bg-gradient-to-b from-[#D8B878] via-[#F4E0AE] to-[#D8B878]" />
                </div>
              </div>
              <span className="mt-5 inline-flex items-center gap-2 rounded-full border border-[var(--t-gold)] bg-[var(--t-accent)] px-6 py-3 text-xs font-semibold tracking-wider uppercase text-[var(--t-accent-contrast)] shadow-md hover:opacity-90">
                Open Final Gift Box
              </span>
            </button>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-2xl rounded-3xl border border-[var(--t-gold)] bg-[var(--t-surface)] p-6 sm:p-8 shadow-lg"
            >
              <div className="mb-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setBoxOpened(false)}
                  aria-label="Close final surprise box"
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Close Box</span>
                </button>
              </div>
              {finalSurprise.message ? (
                <p className="whitespace-pre-wrap font-serif text-2xl italic leading-relaxed text-[var(--t-accent)]">
                  {finalSurprise.message}
                </p>
              ) : (
                <p className="text-sm text-[var(--t-text-muted)]">
                  {readOnly
                    ? 'Awaiting a final surprise message from the creator.'
                    : 'The final message area is empty. Click “Edit Final Message” below to add your own words.'}
                </p>
              )}

              {readOnly && onSurpriseCompleted && (
                <div className="mt-6 border-t border-[var(--t-border)] pt-5">
                  <button
                    type="button"
                    onClick={onSurpriseCompleted}
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--t-gold)] bg-[var(--t-accent)] px-6 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-md hover:opacity-90"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                    <span>
                      {hasSentResponse
                        ? '🎉 Surprise Completed · View / Edit Your Response'
                        : '🎉 Finish Surprise & Send Response ❤️'}
                    </span>
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </div>

        {/* Edit Final Message Controls */}
        {!readOnly && (
          <div className="mt-8 flex flex-col items-center">
            <button
              type="button"
              onClick={() => {
                if (isEditing && hasUnsavedFinaleDraft) {
                  setConfirmCancelEdit(true);
                  return;
                }
                setHeadline(finalSurprise.headline);
                setMessage(finalSurprise.message);
                setIsEditing((prev) => !prev);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
            >
              <Pencil className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
              <span>{isEditing ? 'Cancel Editing' : 'Edit Final Message'}</span>
            </button>

            {isEditing && (
              <form
                onSubmit={handleSave}
                className="mt-4 w-full max-w-xl rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 text-left space-y-4 shadow-sm"
              >
                <div>
                  <label htmlFor="finale-headline" className="block text-xs font-medium text-[var(--t-accent)]">
                    Final Page Headline
                  </label>
                  <input
                    id="finale-headline"
                    type="text"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="finale-msg" className="block text-xs font-medium text-[var(--t-accent)]">
                    Final Message
                  </label>
                  <textarea
                    id="finale-msg"
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Write your own final surprise message..."
                    className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)]"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-5 py-2 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Save Final Message</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
      <ConfirmCloseDialog
        isOpen={confirmCancelEdit}
        title="Discard final message edits?"
        message="You have unsaved changes to the final surprise message. Discard edits?"
        confirmLabel="Yes, Discard Edits"
        cancelLabel="Keep Editing"
        onConfirm={() => {
          setConfirmCancelEdit(false);
          setHeadline(finalSurprise.headline);
          setMessage(finalSurprise.message);
          setIsEditing(false);
        }}
        onCancel={() => setConfirmCancelEdit(false)}
      />
    </SectionFrame>
  );
};
