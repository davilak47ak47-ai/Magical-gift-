import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Gift, Pencil, RotateCcw, Sparkles, Volume2, X } from 'lucide-react';
import type {
  FunnyEffectsConfig,
  GiftBoxEntry,
  GiftTheme,
  MagicalEffectType,
  SoundEffectId,
  StickerPlacement,
} from '../../types/gift';
import { SOUND_EFFECT_OPTIONS, soundSynth } from '../../utils/soundSynth';
import { ConfirmCloseDialog } from '../ConfirmCloseDialog';
import { FunnyAnimationStage } from '../FunnyAnimationStage';
import { SectionFrame } from '../SectionFrame';
import {
  createStickerPlacement,
  InteractiveStickerLayer,
  StickerGalleryPicker,
} from '../StickerGalleryPicker';

interface Props {
  gifts: GiftBoxEntry[];
  onUpdateGift: (gift: GiftBoxEntry) => void;
  onClose: () => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  onGiftRevealSound: () => void;
  readOnly?: boolean;
  funnyMode?: FunnyEffectsConfig;
  sfxVolume?: number;
  sfxMuted?: boolean;
}

const THEME_STYLES: Record<
  GiftTheme,
  {
    boxBg: string;
    lidBg: string;
    ribbonBg: string;
    bowBorder: string;
    badgeText: string;
  }
> = {
  blush: {
    boxBg: 'from-[#F6DDE5] to-[#ECC4D2]',
    lidBg: 'from-[#FFF9F2] to-[#F6DDE5]',
    ribbonBg: 'from-[#C58B86] via-[#D8B878] to-[#C58B86]',
    bowBorder: 'border-[#D8B878]',
    badgeText: 'text-[#653B4A]',
  },
  burgundy: {
    boxBg: 'from-[#653B4A] to-[#46353B]',
    lidBg: 'from-[#7A4B5C] to-[#653B4A]',
    ribbonBg: 'from-[#D8B878] via-[#F2DFAF] to-[#D8B878]',
    bowBorder: 'border-[#F2DFAF]',
    badgeText: 'text-[#653B4A]',
  },
  lavender: {
    boxBg: 'from-[#E8DDF5] to-[#D6C6EC]',
    lidBg: 'from-[#FFF9F2] to-[#E8DDF5]',
    ribbonBg: 'from-[#C58B86] via-[#D6A5A0] to-[#C58B86]',
    bowBorder: 'border-[#C58B86]',
    badgeText: 'text-[#653B4A]',
  },
  ivory: {
    boxBg: 'from-[#FFF9F2] to-[#F2E6D5]',
    lidBg: 'from-[#FFFFFF] to-[#FFF2DF]',
    ribbonBg: 'from-[#653B4A] via-[#8A5467] to-[#653B4A]',
    bowBorder: 'border-[#D8B878]',
    badgeText: 'text-[#653B4A]',
  },
};

export const GiftsView: React.FC<Props> = ({
  gifts,
  onUpdateGift,
  onClose,
  triggerEffect,
  onGiftRevealSound,
  readOnly = false,
  funnyMode,
  sfxVolume = 0.75,
  sfxMuted = false,
}) => {
  const [openedIds, setOpenedIds] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState('');
  const [draftMessage, setDraftMessage] = useState('');
  const [draftImage, setDraftImage] = useState('');
  const [draftSound, setDraftSound] = useState<SoundEffectId>('chime');
  const [draftButtonLabel, setDraftButtonLabel] = useState('');
  const [draftStickers, setDraftStickers] = useState<StickerPlacement[]>([]);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [confirmDiscardEdit, setConfirmDiscardEdit] = useState(false);

  const handleOpenBox = (box: GiftBoxEntry, e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = ((rect.left + rect.width / 2) / window.innerWidth) * 100;
    const yPct = ((rect.top + rect.height / 2) / window.innerHeight) * 100;

    setOpenedIds((prev) => ({ ...prev, [box.id]: true }));
    const fxId = box.openConfig?.soundEffect;
    if (fxId && fxId !== 'none') {
      soundSynth.playEffectSound(
        fxId,
        sfxVolume,
        sfxMuted,
        box.openConfig?.customAudioUrl || box.openConfig?.customAudioServerUrl,
      );
    } else if (fxId !== 'none') {
      onGiftRevealSound();
    }
    triggerEffect('light', xPct, yPct);
    triggerEffect('hearts', xPct, yPct);
    triggerEffect('balloons', xPct, 85);
    triggerEffect('sparkles', xPct, yPct);
  };

  const handleResetBox = (id: string) => {
    setOpenedIds((prev) => ({ ...prev, [id]: false }));
  };

  const startEdit = (box: GiftBoxEntry) => {
    setEditingId(box.id);
    setDraftLabel(box.label);
    setDraftMessage(box.message);
    setDraftImage(box.imageUrl ?? '');
    setDraftSound(box.openConfig?.soundEffect ?? 'chime');
    setDraftButtonLabel(box.openConfig?.button?.label ?? '');
    setDraftStickers(box.stickers ?? []);
    setShowStickerPicker(false);
  };

  const saveEdit = (box: GiftBoxEntry, e: React.FormEvent) => {
    e.preventDefault();
    onUpdateGift({
      ...box,
      label: draftLabel.trim() || box.label,
      message: draftMessage.trim(),
      imageUrl: draftImage.trim(),
      stickers: draftStickers,
      openConfig: {
        ...box.openConfig,
        soundEffect: draftSound,
        soundTiming: draftSound === 'none' ? 'none' : 'on-open',
        button: draftButtonLabel.trim()
          ? { ...box.openConfig?.button, label: draftButtonLabel.trim() }
          : undefined,
      },
    });
    setEditingId(null);
    setShowStickerPicker(false);
    triggerEffect('sparkles', 50, 45);
  };

  return (
    <SectionFrame
      section="gifts"
      title="Interactive Gift Boxes"
      subtitle="Click any ribboned box to open it with motion & sound, or customize what is hidden inside."
      onClose={onClose}
      hasUnsavedChanges={editingId !== null}
      unsavedMessage="You are currently editing a gift box. Leaving now will discard unsaved gift changes."
      triggerEffect={triggerEffect}
    >
      <div className="grid gap-6 sm:grid-cols-2">
        {gifts.map((box) => {
          const isOpen = Boolean(openedIds[box.id]);
          const isEditing = editingId === box.id;
          const style = THEME_STYLES[box.theme];

          return (
            <article
              key={box.id}
              className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 shadow-xs"
            >
              {!isEditing && <InteractiveStickerLayer stickers={box.stickers ?? []} />}

              <div className="relative z-20 flex items-center justify-between gap-2">
                <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">{box.label}</h2>
                <div className="flex items-center gap-1.5">
                  {isOpen && (
                    <button
                      type="button"
                      onClick={() => handleResetBox(box.id)}
                      aria-label={`Wrap ${box.label} again`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--t-border)] px-2.5 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Wrap</span>
                    </button>
                  )}
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => (isEditing ? setConfirmDiscardEdit(true) : startEdit(box))}
                      aria-label={`Edit ${box.label}`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--t-border)] px-2.5 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>{isEditing ? 'Cancel' : 'Edit'}</span>
                    </button>
                  )}
                </div>
              </div>

              {!readOnly && isEditing ? (
                <form onSubmit={(e) => saveEdit(box, e)} className="relative z-20 mt-5 space-y-3">
                  <div>
                    <label htmlFor={`gift-label-${box.id}`} className="block text-xs font-medium text-[var(--t-accent)]">
                      Box Label
                    </label>
                    <input
                      id={`gift-label-${box.id}`}
                      type="text"
                      value={draftLabel}
                      onChange={(e) => setDraftLabel(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                    />
                  </div>
                  <div>
                    <label htmlFor={`gift-msg-${box.id}`} className="block text-xs font-medium text-[var(--t-accent)]">
                      Gift Message Revealed Inside
                    </label>
                    <textarea
                      id={`gift-msg-${box.id}`}
                      rows={3}
                      value={draftMessage}
                      onChange={(e) => setDraftMessage(e.target.value)}
                      placeholder="Write your gift reveal message here..."
                      className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)]"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor={`gift-img-${box.id}`} className="block text-xs font-medium text-[var(--t-accent)]">
                        Optional Gift Image URL
                      </label>
                      <input
                        id={`gift-img-${box.id}`}
                        type="url"
                        value={draftImage}
                        onChange={(e) => setDraftImage(e.target.value)}
                        placeholder="https://..."
                        className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                      />
                    </div>
                    <div>
                      <label htmlFor={`gift-btn-${box.id}`} className="block text-xs font-medium text-[var(--t-accent)]">
                        Open Button Label
                      </label>
                      <input
                        id={`gift-btn-${box.id}`}
                        type="text"
                        value={draftButtonLabel}
                        onChange={(e) => setDraftButtonLabel(e.target.value)}
                        placeholder="Click to Open Gift"
                        className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor={`gift-sfx-${box.id}`} className="block text-xs font-medium text-[var(--t-accent)]">
                      Reveal Sound Effect
                    </label>
                    <div className="mt-1 flex items-center gap-2">
                      <select
                        id={`gift-sfx-${box.id}`}
                        value={draftSound}
                        onChange={(e) => setDraftSound(e.target.value as SoundEffectId)}
                        className="flex-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                      >
                        {SOUND_EFFECT_OPTIONS.filter((o) => o.id !== 'custom').map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => soundSynth.playEffectSound(draftSound, sfxVolume, false)}
                        className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Test</span>
                      </button>
                    </div>
                  </div>

                  {/* Interactive Sticker Attachment Preview */}
                  <div className="space-y-2 rounded-2xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--t-accent)]">
                        Box Stickers ({draftStickers.length}) — Drag on card below
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowStickerPicker((p) => !p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                      >
                        <Sparkles className="h-3 w-3 text-[var(--t-gold)]" />
                        <span>{showStickerPicker ? 'Hide Stickers' : 'Add Sticker'}</span>
                      </button>
                    </div>

                    <div className="relative h-28 overflow-hidden rounded-xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)]">
                      <InteractiveStickerLayer
                        stickers={draftStickers}
                        editable
                        onChange={setDraftStickers}
                      />
                      {draftStickers.length === 0 && (
                        <div className="flex h-full items-center justify-center text-[11px] text-[var(--t-text-muted)]">
                          Click &ldquo;Add Sticker&rdquo; to decorate this gift box
                        </div>
                      )}
                    </div>

                    {showStickerPicker && (
                      <StickerGalleryPicker
                        onClose={() => setShowStickerPicker(false)}
                        onSelectSticker={(stickerId) =>
                          setDraftStickers((prev) => [...prev, createStickerPlacement(stickerId)])
                        }
                      />
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
                    >
                      Save Gift
                    </button>
                  </div>
                </form>
              ) : (
                <div className="perspective-1000 relative z-20 mt-6 flex min-h-[230px] flex-col items-center justify-center">
                  {!isOpen ? (
                    <button
                      type="button"
                      onClick={(e) => handleOpenBox(box, e)}
                      aria-label={`Open ${box.label}`}
                      className="group preserve-3d relative flex flex-col items-center focus-visible:outline-2 focus-visible:outline-[var(--t-gold)]"
                    >
                      {/* Bow */}
                      <div className="relative -mb-1.5 flex items-center justify-center transition-transform duration-300 group-hover:-translate-y-1">
                        <div className={`h-5 w-7 -rotate-12 rounded-full border-2 ${style.bowBorder} bg-[#FFF9F2]/90`} />
                        <div className={`z-10 -mx-1.5 h-4 w-4 rounded-full border ${style.bowBorder} bg-[#D8B878]`} />
                        <div className={`h-5 w-7 rotate-12 rounded-full border-2 ${style.bowBorder} bg-[#FFF9F2]/90`} />
                      </div>
                      {/* Lid */}
                      <div
                        className={`relative z-10 flex h-8 w-36 items-center justify-center rounded-lg border border-[#D8B878]/80 bg-gradient-to-b ${style.lidBg} shadow-sm transition-transform duration-300 group-hover:-translate-y-1`}
                      >
                        <div className={`h-full w-5 bg-gradient-to-r ${style.ribbonBg}`} />
                      </div>
                      {/* Box Body */}
                      <div
                        className={`relative -mt-0.5 flex h-24 w-32 items-center justify-center overflow-hidden rounded-b-xl border border-t-0 border-[#D8B878]/70 bg-gradient-to-b ${style.boxBg} shadow-lg`}
                      >
                        <div className={`h-full w-5 bg-gradient-to-r ${style.ribbonBg}`} />
                        <div className={`absolute inset-x-0 top-1/2 h-4 -translate-y-1/2 bg-gradient-to-b ${style.ribbonBg} opacity-90`} />
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--t-accent)] group-hover:underline">
                        <Gift className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                        <span>{box.openConfig?.button?.label?.trim() || 'Click to Open Gift'}</span>
                      </span>
                    </button>
                  ) : (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.86, y: 14 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      className="vellum-card relative w-full rounded-2xl p-5 text-center shadow-inner"
                    >
                      <div className="mb-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleResetBox(box.id)}
                          aria-label={`Close ${box.label}`}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Close Box</span>
                        </button>
                      </div>
                      {funnyMode?.enabled && funnyMode.defaultAnimation !== 'none' && (
                        <div className="mb-3">
                          <FunnyAnimationStage
                            animationId={box.openConfig?.funnyAnimation && box.openConfig.funnyAnimation !== 'none' ? box.openConfig.funnyAnimation : funnyMode.defaultAnimation}
                            characterId={box.openConfig?.funnyCharacter || funnyMode.character}
                            speed={box.openConfig?.funnySpeed ?? funnyMode.speed}
                          />
                        </div>
                      )}
                      {box.imageUrl && (
                        <img
                          src={box.imageUrl}
                          alt={box.label}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="mx-auto mb-3 max-h-36 rounded-xl object-cover shadow-xs"
                        />
                      )}
                      {box.message ? (
                        <p className="whitespace-pre-wrap font-serif text-xl leading-relaxed text-[var(--t-accent)]">
                          {box.message}
                        </p>
                      ) : (
                        <div className="space-y-2 py-3">
                          <p className="text-sm font-medium text-[var(--t-accent)]">
                            This gift box is currently empty.
                          </p>
                          {!readOnly && (
                            <p className="text-xs text-[var(--t-text-muted)]">
                              Click &ldquo;Edit&rdquo; above to place your own surprise message inside.
                            </p>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      <ConfirmCloseDialog
        isOpen={confirmDiscardEdit}
        title="Discard gift box edits?"
        message="You have unsaved changes to this gift box. Cancel editing and discard changes?"
        confirmLabel="Yes, Discard Edits"
        cancelLabel="Keep Editing"
        onConfirm={() => {
          setConfirmDiscardEdit(false);
          setEditingId(null);
          setShowStickerPicker(false);
        }}
        onCancel={() => setConfirmDiscardEdit(false)}
      />
    </SectionFrame>
  );
};

