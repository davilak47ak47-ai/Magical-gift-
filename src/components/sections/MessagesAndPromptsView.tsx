import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Heart, ImagePlus, Pencil, Plus, Sparkles, Trash2, Volume2, Wand2, ZoomIn } from 'lucide-react';
import type {
  FunnyEffectsConfig,
  MagicalEffectType,
  PhotoEditAdjustments,
  PhotoEntry,
  RevealAnimationStyle,
  SoundEffectId,
  StickerPlacement,
  TextEntry,
} from '../../types/gift';
import { PhotoEditorModal } from '../PhotoEditorModal';
import { createId } from '../../utils/giftLogic';
import { SOUND_EFFECT_OPTIONS, soundSynth } from '../../utils/soundSynth';
import { ConfirmCloseDialog } from '../ConfirmCloseDialog';
import { SectionFrame } from '../SectionFrame';
import { SealedItemRevealCard } from '../SealedItemRevealCard';
import {
  createStickerPlacement,
  InteractiveStickerLayer,
  StickerGalleryPicker,
} from '../StickerGalleryPicker';

interface TextSectionProps {
  mode: 'messages' | 'funny-corner' | 'jokes';
  items: TextEntry[];
  photos?: PhotoEntry[];
  onSaveEntry: (entry: TextEntry) => void;
  onDeleteEntry: (id: string) => void;
  onSavePhoto?: (photo: PhotoEntry) => void;
  onDeletePhoto?: (id: string) => void;
  onOpenPhotoLightbox?: (photos: PhotoEntry[], index: number) => void;
  onOpenPhotoEditor?: (photo: PhotoEntry) => void;
  onClose: () => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  readOnly?: boolean;
  funnyMode?: FunnyEffectsConfig;
  sfxVolume?: number;
  sfxMuted?: boolean;
}

const SECTION_META = {
  messages: {
    title: 'Personal Messages & Memories',
    subtitle: 'Your own personal notes, messages, and treasured photographs.',
    addLabel: 'Add Message',
    emptyTitle: 'No messages added yet',
    emptyDesc: 'Click "Add Message" to write your own personal message or upload photos below.',
    titleLabel: 'Message Heading',
    bodyLabel: 'Your Message',
    effect: 'hearts' as MagicalEffectType,
  },
  'funny-corner': {
    title: 'Funny Corner',
    subtitle: 'Add your own playful questions, prompts, or inside stories.',
    addLabel: 'Add Funny Question',
    emptyTitle: 'Funny Corner is empty',
    emptyDesc: 'No pre-written prompts here—click "Add Funny Question" to create your own.',
    titleLabel: 'Question or Prompt',
    bodyLabel: 'Playful Answer or Note (optional)',
    effect: 'balloons' as MagicalEffectType,
  },
  jokes: {
    title: 'Jokes Collection',
    subtitle: 'Save your favorite jokes or lighthearted punchlines to reveal on click.',
    addLabel: 'Add Joke',
    emptyTitle: 'No jokes added yet',
    emptyDesc: 'Add your own jokes whenever you are ready—click "Add Joke" to begin.',
    titleLabel: 'Joke Setup',
    bodyLabel: 'Punchline',
    effect: 'sparkles' as MagicalEffectType,
  },
};

export const MessagesAndPromptsView: React.FC<TextSectionProps> = ({
  mode,
  items,
  photos = [],
  onSaveEntry,
  onDeleteEntry,
  onSavePhoto,
  onDeletePhoto,
  onOpenPhotoLightbox,
  onOpenPhotoEditor,
  onClose,
  triggerEffect,
  readOnly = false,
  funnyMode,
  sfxVolume = 0.75,
  sfxMuted = false,
}) => {
  const meta = SECTION_META[mode];
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [openSound, setOpenSound] = useState<SoundEffectId>(mode === 'jokes' ? 'playful-boing' : 'chime');
  const [revealAnim, setRevealAnim] = useState<RevealAnimationStyle>('ribbon-unfold');
  const [buttonLabel, setButtonLabel] = useState('');
  const [stickers, setStickers] = useState<StickerPlacement[]>([]);
  const [showCustomizers, setShowCustomizers] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Photo upload form for Messages mode
  const [showPhotoForm, setShowPhotoForm] = useState(false);
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoOriginalUrl, setPhotoOriginalUrl] = useState('');
  const [photoEditRecipe, setPhotoEditRecipe] = useState<PhotoEditAdjustments | undefined>(undefined);
  const [draftStudioOpen, setDraftStudioOpen] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [confirmDiscardForm, setConfirmDiscardForm] = useState(false);

  const hasUnsavedFormDraft = Boolean(showForm && (title.trim() || body.trim() || stickers.length > 0));
  const hasUnsavedSectionWork = Boolean(
    hasUnsavedFormDraft || (showPhotoForm && (photoUrl.trim() || photoCaption.trim())),
  );

  const openNewForm = () => {
    setEditingId(null);
    setTitle('');
    setBody('');
    setOpenSound(mode === 'jokes' ? 'playful-boing' : 'chime');
    setRevealAnim('ribbon-unfold');
    setButtonLabel('');
    setStickers([]);
    setShowCustomizers(false);
    setShowForm(true);
  };

  const openEditForm = (entry: TextEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setBody(entry.body);
    setOpenSound(entry.openConfig?.soundEffect ?? (mode === 'jokes' ? 'playful-boing' : 'chime'));
    setRevealAnim(entry.openConfig?.animation ?? 'ribbon-unfold');
    setButtonLabel(entry.openConfig?.button?.label ?? '');
    setStickers(entry.stickers ?? []);
    setShowCustomizers(false);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !body.trim()) return;
    onSaveEntry({
      id: editingId ?? createId(mode),
      title: title.trim() || 'Untitled',
      body: body.trim(),
      stickers,
      openConfig: {
        animation: revealAnim,
        soundEffect: openSound,
        soundTiming: openSound === 'none' ? 'none' : 'on-open',
        button: buttonLabel.trim() ? { label: buttonLabel.trim() } : undefined,
      },
      createdAt: new Date().toLocaleDateString(),
    });
    setShowForm(false);
    setEditingId(null);
    setTitle('');
    setBody('');
    setStickers([]);
    triggerEffect(meta.effect, 50, 45);
  };

  const handlePhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
        setPhotoOriginalUrl(reader.result);
        setPhotoEditRecipe(undefined);
        setPhotoError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSavePhotoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoUrl.trim()) {
      setPhotoError('Please enter an image URL or upload a photo file.');
      return;
    }
    onSavePhoto?.({
      id: createId('photo'),
      caption: photoCaption.trim(),
      imageUrl: photoUrl.trim(),
      originalImageUrl: photoOriginalUrl.trim() || photoUrl.trim(),
      editRecipe: photoEditRecipe,
      dateLabel: new Date().toLocaleDateString(),
    });
    setPhotoCaption('');
    setPhotoUrl('');
    setPhotoOriginalUrl('');
    setPhotoEditRecipe(undefined);
    setPhotoError('');
    setShowPhotoForm(false);
    triggerEffect('hearts', 55, 50);
  };

  return (
    <SectionFrame
      section={mode}
      title={meta.title}
      subtitle={meta.subtitle}
      onClose={onClose}
      hasUnsavedChanges={hasUnsavedSectionWork}
      unsavedMessage="You have an unsaved message or photo draft. Leaving now will discard it."
      onQuickAdd={readOnly ? undefined : openNewForm}
      quickAddLabel={meta.addLabel}
      triggerEffect={triggerEffect}
    >
      {/* Add / Edit Form */}
      {!readOnly && showForm && (
        <motion.form
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSubmit}
          className="mb-8 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 shadow-sm"
        >
          <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
            {editingId ? `Edit ${meta.addLabel.replace('Add ', '')}` : meta.addLabel}
          </h2>
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor={`${mode}-title`} className="block text-xs font-medium text-[var(--t-accent)]">
                {meta.titleLabel}
              </label>
              <input
                id={`${mode}-title`}
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`Enter ${meta.titleLabel.toLowerCase()}`}
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor={`${mode}-body`} className="block text-xs font-medium text-[var(--t-accent)]">
                {meta.bodyLabel}
              </label>
              <textarea
                id={`${mode}-body`}
                rows={4}
                required={mode === 'messages'}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={`Write ${meta.bodyLabel.toLowerCase()}...`}
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)] focus:border-[var(--t-gold)] focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3.5 space-y-3">
              <button
                type="button"
                onClick={() => setShowCustomizers((p) => !p)}
                className="flex w-full items-center justify-between text-xs font-semibold text-[var(--t-accent)]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                  <span>Stickers ({stickers.length}), Reveal Animation &amp; SFX</span>
                </span>
                <span className="text-[11px] text-[var(--t-secondary)]">
                  {showCustomizers ? 'Hide' : 'Customize'}
                </span>
              </button>

              {showCustomizers && (
                <div className="space-y-3 border-t border-[var(--t-border)] pt-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--t-accent)]">
                        Reveal Animation
                      </label>
                      <select
                        value={revealAnim}
                        onChange={(e) => setRevealAnim(e.target.value as RevealAnimationStyle)}
                        className="mt-1 w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 text-xs"
                      >
                        <option value="ribbon-unfold">Ribbon Unfold</option>
                        <option value="card-flip">3D Card Flip</option>
                        <option value="curtain-pop">Celebration Pop</option>
                        <option value="magic-glow">Magic Glow</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--t-accent)]">
                        Open Sound Effect
                      </label>
                      <div className="mt-1 flex items-center gap-1.5">
                        <select
                          value={openSound}
                          onChange={(e) => setOpenSound(e.target.value as SoundEffectId)}
                          className="flex-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 text-xs"
                        >
                          {SOUND_EFFECT_OPTIONS.filter((o) => o.id !== 'custom').map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => soundSynth.playEffectSound(openSound, sfxVolume, false)}
                          aria-label="Test reveal sound"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)]"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--t-accent)]">
                        Reveal Button Text
                      </label>
                      <input
                        type="text"
                        value={buttonLabel}
                        onChange={(e) => setButtonLabel(e.target.value)}
                        placeholder={mode === 'jokes' ? 'Open Joke' : 'Tap to Open Surprise'}
                        className="mt-1 w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="relative h-24 overflow-hidden rounded-xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)]">
                    <InteractiveStickerLayer stickers={stickers} editable onChange={setStickers} />
                    {stickers.length === 0 && (
                      <div className="flex h-full items-center justify-center text-[11px] text-[var(--t-text-muted)]">
                        Select stickers below, then drag them anywhere on this card
                      </div>
                    )}
                  </div>
                  <StickerGalleryPicker
                    onClose={() => setShowCustomizers(false)}
                    onSelectSticker={(stickerId) =>
                      setStickers((prev) => [...prev, createStickerPlacement(stickerId)])
                    }
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (hasUnsavedFormDraft) {
                    setConfirmDiscardForm(true);
                  } else {
                    setShowForm(false);
                  }
                }}
                className="rounded-xl border border-[var(--t-border)] px-4 py-2 text-xs font-medium text-[var(--t-text)] hover:bg-[var(--t-surface-soft)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[var(--t-accent)] px-5 py-2 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
              >
                Save Entry
              </button>
            </div>
          </div>
        </motion.form>
      )}

      {/* Entries List or Empty State */}
      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)]/70 px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--t-surface-alt)] text-[var(--t-accent)]">
            {mode === 'messages' ? <Heart className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
          </div>
          <h3 className="mt-4 font-serif text-2xl font-semibold text-[var(--t-accent)]">
            {meta.emptyTitle}
          </h3>
          <p className="mt-1 max-w-md text-sm text-[var(--t-text-muted)]">
            {readOnly ? 'Nothing has been added to this chapter yet.' : meta.emptyDesc}
          </p>
          {!readOnly && (
            <button
              type="button"
              onClick={openNewForm}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2.5 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{meta.addLabel}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {items.map((item) => {
            const isRevealed = Boolean(revealedIds[item.id]);
            const isSpoilerMode = mode === 'jokes' || mode === 'funny-corner';
            const badgeText =
              mode === 'jokes' ? 'Sealed Joke' : mode === 'funny-corner' ? 'Funny Surprise' : 'Sealed Message';

            return (
              <SealedItemRevealCard
                key={item.id}
                title={readOnly && mode === 'messages' ? 'Tap to Read Personal Message' : item.title}
                subtitle={readOnly && mode === 'messages' ? 'A special keepsake sealed for you' : undefined}
                badge={badgeText}
                openConfig={item.openConfig}
                funnyMode={funnyMode}
                stickers={item.stickers}
                sfxVolume={sfxVolume}
                sfxMuted={sfxMuted}
                defaultOpen={!readOnly}
                onTriggerEffect={triggerEffect}
              >
                {() => (
                  <div className="flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                          {item.title}
                        </h3>
                        {!readOnly && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditForm(item)}
                              aria-label={`Edit ${item.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteEntry(item.id)}
                              aria-label={`Delete ${item.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-secondary)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {item.body && (
                        isSpoilerMode && !isRevealed ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              triggerEffect(
                                meta.effect,
                                (rect.left / window.innerWidth) * 100,
                                (rect.top / window.innerHeight) * 100,
                              );
                              soundSynth.playEffectSound(
                                item.openConfig?.soundEffect || 'playful-boing',
                                sfxVolume,
                                sfxMuted,
                              );
                              setRevealedIds((prev) => ({ ...prev, [item.id]: true }));
                            }}
                            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] px-4 py-2 text-xs font-medium text-[var(--t-accent)] transition hover:opacity-90"
                          >
                            <Sparkles className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                            <span>{mode === 'jokes' ? 'Reveal Punchline' : 'Reveal Answer'}</span>
                          </button>
                        ) : (
                          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--t-text)]">
                            {item.body}
                          </p>
                        )
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[var(--t-border)] pt-3 text-xs text-[var(--t-text-muted)]">
                      <span>{item.createdAt}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          triggerEffect(
                            meta.effect,
                            (rect.left / window.innerWidth) * 100,
                            (rect.top / window.innerHeight) * 100,
                          );
                        }}
                        className="inline-flex items-center gap-1 font-medium text-[var(--t-secondary)] hover:text-[var(--t-accent)]"
                      >
                        <Heart className="h-3.5 w-3.5" />
                        <span>Celebrate</span>
                      </button>
                    </div>
                  </div>
                )}
              </SealedItemRevealCard>
            );
          })}
        </div>
      )}

      {/* Photo Memories Sub-section in Messages */}
      {mode === 'messages' && (!readOnly || photos.length > 0) && (
        <div className="mt-12 border-t border-[var(--t-border)] pt-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                Photo Memories
              </h2>
              <p className="text-xs text-[var(--t-text-muted)]">
                {readOnly
                  ? 'Cherished photographs curated for you.'
                  : 'Upload cherished photographs or paste an image link to pair with your messages.'}
              </p>
            </div>
            {!readOnly && onSavePhoto && (
              <button
                type="button"
                onClick={() => setShowPhotoForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2 text-xs font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
              >
                <ImagePlus className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                <span>{showPhotoForm ? 'Cancel' : 'Add Photo'}</span>
              </button>
            )}
          </div>

          {!readOnly && showPhotoForm && onSavePhoto && (
            <form
              onSubmit={handleSavePhotoSubmit}
              className="mt-4 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="photo-url-input" className="block text-xs font-medium text-[var(--t-accent)]">
                    Image URL
                  </label>
                  <input
                    id="photo-url-input"
                    type="url"
                    value={photoUrl.startsWith('data:') ? '' : photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="photo-file-input" className="block text-xs font-medium text-[var(--t-accent)]">
                    Or Upload Image File
                  </label>
                  <input
                    id="photo-file-input"
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoFile}
                    className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1.5 text-xs text-[var(--t-text)]"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="photo-caption-input" className="block text-xs font-medium text-[var(--t-accent)]">
                  Photo Caption (optional)
                </label>
                <input
                  id="photo-caption-input"
                  type="text"
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder="Write a caption for this memory"
                  className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-xs text-[var(--t-text)]"
                />
              </div>
              {photoError && <p className="text-xs text-[var(--t-accent)]">{photoError}</p>}
              <div className="flex flex-wrap items-center justify-end gap-2">
                {photoUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => setDraftStudioOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-surface-soft)] px-4 py-2 text-xs font-semibold text-[var(--t-accent)] hover:opacity-90"
                  >
                    <Wand2 className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                    <span>Edit Filters, Blur &amp; Crop</span>
                  </button>
                )}
                <button
                  type="submit"
                  className="rounded-xl bg-[var(--t-accent)] px-4 py-2 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
                >
                  Save Photo
                </button>
              </div>
            </form>
          )}

          {photos.length === 0 ? (
            <p className="mt-4 text-sm italic text-[var(--t-text-muted)]">
              No photos added yet.
            </p>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {photos.map((photo, idx) => (
                <figure
                  key={photo.id}
                  className="overflow-hidden rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] shadow-xs"
                >
                  <button
                    type="button"
                    data-testid={`gallery-photo-${photo.id}`}
                    onClick={() => onOpenPhotoLightbox?.(photos, idx)}
                    aria-label={`View full size photo: ${photo.caption || `Photo ${idx + 1}`}`}
                    className="group relative block aspect-[4/3] w-full overflow-hidden bg-[var(--t-surface-soft)] focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
                  >
                    <img
                      src={photo.imageUrl}
                      alt={photo.caption || 'Saved memory'}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white opacity-85 backdrop-blur-xs transition group-hover:opacity-100">
                      <ZoomIn className="h-3.5 w-3.5" />
                      <span>View</span>
                    </span>
                  </button>
                  <figcaption className="flex items-center justify-between gap-2 px-4 py-3 text-xs text-[var(--t-text)]">
                    <span className="truncate font-medium">{photo.caption || photo.dateLabel}</span>
                    {!readOnly && (
                      <div className="flex items-center gap-1 shrink-0">
                        {onOpenPhotoEditor && (
                          <button
                            type="button"
                            onClick={() => onOpenPhotoEditor(photo)}
                            aria-label={`Open ${photo.caption || 'photo'} in Photo Studio`}
                            title="Edit in Photo Studio (14 Filters & Crop)"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                          >
                            <Wand2 className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                          </button>
                        )}
                        {onDeletePhoto && (
                          <button
                            type="button"
                            onClick={() => onDeletePhoto(photo.id)}
                            aria-label={`Delete photo ${photo.caption || photo.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-secondary)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>
      )}

      <PhotoEditorModal
        isOpen={draftStudioOpen && Boolean(photoUrl.trim())}
        initialImageUrl={photoUrl}
        originalImageUrl={photoOriginalUrl || photoUrl}
        initialRecipe={photoEditRecipe}
        initialCaption={photoCaption}
        onSaveEdited={(res) => {
          setPhotoUrl(res.imageUrl);
          setPhotoOriginalUrl(res.originalImageUrl);
          setPhotoEditRecipe(res.editRecipe);
          if (typeof res.caption === 'string') setPhotoCaption(res.caption);
          setDraftStudioOpen(false);
        }}
        onClose={() => setDraftStudioOpen(false)}
      />

      <ConfirmCloseDialog
        isOpen={confirmDiscardForm}
        title="Discard unsaved entry?"
        message="You have typed content that has not been saved yet. Discard this draft?"
        confirmLabel="Yes, Discard Draft"
        cancelLabel="Keep Writing"
        onConfirm={() => {
          setConfirmDiscardForm(false);
          setShowForm(false);
          setEditingId(null);
          setTitle('');
          setBody('');
          setStickers([]);
        }}
        onCancel={() => setConfirmDiscardForm(false)}
      />
    </SectionFrame>
  );
};
