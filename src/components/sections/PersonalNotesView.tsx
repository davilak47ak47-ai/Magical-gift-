import React, { useState } from 'react';
import { NotebookPen, Pencil, Plus, Sparkles, Trash2, Volume2 } from 'lucide-react';
import type {
  FunnyEffectsConfig,
  MagicalEffectType,
  NoteDesignStyle,
  NoteEntryType,
  PersonalNoteEntry,
  SoundEffectId,
  StickerPlacement,
} from '../../types/gift';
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

interface Props {
  notes: PersonalNoteEntry[];
  onSaveNote: (note: PersonalNoteEntry) => void;
  onDeleteNote: (id: string) => void;
  onClose: () => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  readOnly?: boolean;
  funnyMode?: FunnyEffectsConfig;
  sfxVolume?: number;
  sfxMuted?: boolean;
}

const NOTE_DESIGNS: Record<
  NoteDesignStyle,
  { label: string; cardClass: string; accentClass: string }
> = {
  parchment: {
    label: 'Cream Parchment',
    cardClass: 'bg-[#FFF9F2] border-[#D8B878]/65',
    accentClass: 'text-[#653B4A]',
  },
  blush: {
    label: 'Blush Silk',
    cardClass: 'bg-gradient-to-br from-[#F6DDE5]/75 to-[#FFF9F2] border-[#C58B86]/60',
    accentClass: 'text-[#653B4A]',
  },
  lavender: {
    label: 'Soft Lavender',
    cardClass: 'bg-gradient-to-br from-[#E8DDF5]/75 to-[#FFF9F2] border-[#C58B86]/50',
    accentClass: 'text-[#653B4A]',
  },
  botanical: {
    label: 'Rose & Gold',
    cardClass: 'bg-gradient-to-tr from-[#F6DDE5]/45 via-[#FFF9F2] to-[#E8DDF5]/45 border-[#D8B878]/70',
    accentClass: 'text-[#653B4A]',
  },
};

export const PersonalNotesView: React.FC<Props> = ({
  notes,
  onSaveNote,
  onDeleteNote,
  onClose,
  triggerEffect,
  readOnly = false,
  funnyMode,
  sfxVolume = 0.75,
  sfxMuted = false,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [designStyle, setDesignStyle] = useState<NoteDesignStyle>('parchment');
  const [entryType, setEntryType] = useState<NoteEntryType>('note');
  const [openSound, setOpenSound] = useState<SoundEffectId>('page-unfold');
  const [buttonLabel, setButtonLabel] = useState('');
  const [stickers, setStickers] = useState<StickerPlacement[]>([]);
  const [showExtras, setShowExtras] = useState(false);
  const [confirmDiscardForm, setConfirmDiscardForm] = useState(false);

  const hasUnsavedNoteDraft = Boolean(showForm && (title.trim() || body.trim() || stickers.length > 0));

  const openNew = () => {
    setEditingId(null);
    setTitle('');
    setBody('');
    setDesignStyle('parchment');
    setEntryType('note');
    setOpenSound('page-unfold');
    setButtonLabel('');
    setStickers([]);
    setShowExtras(false);
    setShowForm(true);
  };

  const openEdit = (note: PersonalNoteEntry) => {
    setEditingId(note.id);
    setTitle(note.title);
    setBody(note.body);
    setDesignStyle(note.designStyle);
    setEntryType(note.entryType === 'poetry' ? 'poetry' : 'note');
    setOpenSound(note.openConfig?.soundEffect ?? 'page-unfold');
    setButtonLabel(note.openConfig?.button?.label ?? '');
    setStickers(note.stickers ?? []);
    setShowExtras(false);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !body.trim()) return;
    onSaveNote({
      id: editingId ?? createId('note'),
      title: title.trim() || (entryType === 'poetry' ? 'Untitled Poem' : 'Personal Note'),
      body: body.trim(),
      designStyle,
      entryType,
      stickers,
      openConfig: {
        animation: 'ribbon-unfold',
        soundEffect: openSound,
        soundTiming: openSound === 'none' ? 'none' : 'on-open',
        button: buttonLabel.trim() ? { label: buttonLabel.trim() } : undefined,
      },
      updatedAt: new Date().toLocaleDateString(),
    });
    setShowForm(false);
    setEditingId(null);
    setStickers([]);
    triggerEffect('stars', 50, 45);
  };

  return (
    <SectionFrame
      section="personal-notes"
      title="Personal Notes & Poetry"
      subtitle="Compose personal notes and heartfelt poetry on keepsake pastel stationery."
      onClose={onClose}
      hasUnsavedChanges={hasUnsavedNoteDraft}
      unsavedMessage="You have an unsaved note or poem draft. Leaving now will discard it."
      onQuickAdd={readOnly ? undefined : openNew}
      quickAddLabel="New Note / Poem"
      triggerEffect={triggerEffect}
    >
      {!readOnly && showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-8 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 space-y-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
              {editingId ? 'Edit Entry' : 'Create Note or Poetry'}
            </h2>
            <div className="flex items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-1">
              <button
                type="button"
                onClick={() => setEntryType('note')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  entryType === 'note'
                    ? 'bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                    : 'text-[var(--t-text-muted)]'
                }`}
              >
                Personal Note
              </button>
              <button
                type="button"
                onClick={() => setEntryType('poetry')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  entryType === 'poetry'
                    ? 'bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                    : 'text-[var(--t-text-muted)]'
                }`}
              >
                Poetry
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="note-title" className="block text-xs font-medium text-[var(--t-accent)]">
                Note Title
              </label>
              <input
                id="note-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter note title"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-[var(--t-accent)]">Stationery Design</span>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {(Object.keys(NOTE_DESIGNS) as NoteDesignStyle[]).map((styleKey) => (
                  <button
                    key={styleKey}
                    type="button"
                    onClick={() => setDesignStyle(styleKey)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      designStyle === styleKey
                        ? 'border-[var(--t-accent)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)]'
                        : 'border-[var(--t-border)] bg-[var(--t-bg)] text-[var(--t-text)] hover:bg-[var(--t-surface-soft)]'
                    }`}
                  >
                    {NOTE_DESIGNS[styleKey].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="note-body" className="block text-xs font-medium text-[var(--t-accent)]">
              Note Text
            </label>
            <textarea
              id="note-body"
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your note here..."
              className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2.5 text-sm text-[var(--t-text)]"
            />
          </div>

          <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] p-3.5 space-y-3">
            <button
              type="button"
              onClick={() => setShowExtras((p) => !p)}
              className="flex w-full items-center justify-between text-xs font-semibold text-[var(--t-accent)]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                <span>Stickers ({stickers.length}), Reveal Button &amp; SFX</span>
              </span>
              <span className="text-[11px] text-[var(--t-secondary)]">
                {showExtras ? 'Hide' : 'Customize'}
              </span>
            </button>

            {showExtras && (
              <div className="space-y-3 border-t border-[var(--t-border)] pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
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
                      Reveal Button Label
                    </label>
                    <input
                      type="text"
                      value={buttonLabel}
                      onChange={(e) => setButtonLabel(e.target.value)}
                      placeholder="Open Keepsake Note"
                      className="mt-1 w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="relative h-24 overflow-hidden rounded-xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)]">
                  <InteractiveStickerLayer stickers={stickers} editable onChange={setStickers} />
                  {stickers.length === 0 && (
                    <div className="flex h-full items-center justify-center text-[11px] text-[var(--t-text-muted)]">
                      Add stickers below &amp; drag them anywhere on your note
                    </div>
                  )}
                </div>

                <StickerGalleryPicker
                  onClose={() => setShowExtras(false)}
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
                if (hasUnsavedNoteDraft) {
                  setConfirmDiscardForm(true);
                } else {
                  setShowForm(false);
                  setEditingId(null);
                  setTitle('');
                  setBody('');
                  setStickers([]);
                }
              }}
              className="rounded-xl border border-[var(--t-border)] px-4 py-2 text-xs font-medium text-[var(--t-text)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--t-accent)] px-5 py-2 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
            >
              {editingId ? 'Save Changes' : 'Save Note'}
            </button>
          </div>
        </form>
      )}

      {notes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)]/70 px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--t-surface-alt)] text-[var(--t-accent)]">
            <NotebookPen className="h-5 w-5" />
          </div>
          <h3 className="mt-4 font-serif text-2xl font-semibold text-[var(--t-accent)]">
            No personal notes or poetry yet
          </h3>
          <p className="mt-1 max-w-md text-sm text-[var(--t-text-muted)]">
            {readOnly
              ? 'No notes or poems have been added to this keepsake yet.'
              : 'Create custom pastel notes or poetry, choose stationery styles, and share them in your surprise.'}
          </p>
          {!readOnly && (
            <button
              type="button"
              onClick={openNew}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2.5 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create First Note or Poem</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {notes.map((note) => {
            const theme = NOTE_DESIGNS[note.designStyle] ?? NOTE_DESIGNS.parchment;
            const isPoem = note.entryType === 'poetry';
            return (
              <SealedItemRevealCard
                key={note.id}
                title={note.title}
                badge={isPoem ? 'Sealed Poem' : 'Sealed Note'}
                openConfig={note.openConfig}
                funnyMode={funnyMode}
                stickers={note.stickers}
                sfxVolume={sfxVolume}
                sfxMuted={sfxMuted}
                defaultOpen={!readOnly}
                onTriggerEffect={triggerEffect}
              >
                {() => (
                  <div className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs ${theme.cardClass}`}>
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className={isPoem ? 'flex-1 text-center' : ''}>
                          {isPoem && (
                            <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C58B86]">
                              Poetry
                            </p>
                          )}
                          <h3 className={`font-serif text-2xl font-semibold ${theme.accentClass}`}>
                            {note.title}
                          </h3>
                        </div>
                        {!readOnly && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(note)}
                              aria-label={`Edit note ${note.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#653B4A]/70 hover:bg-white/60 hover:text-[#653B4A]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteNote(note.id)}
                              aria-label={`Delete note ${note.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#C58B86] hover:bg-white/60 hover:text-[#653B4A]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <p
                        className={`mt-3 whitespace-pre-wrap leading-relaxed text-[#46353B]/90 ${
                          isPoem ? 'text-center font-serif text-base italic' : 'text-sm'
                        }`}
                      >
                        {note.body}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-[#D8B878]/30 pt-3 text-xs text-[#46353B]/65">
                      <span>{isPoem ? `Poetry · ${theme.label}` : theme.label}</span>
                      <span>{note.updatedAt}</span>
                    </div>
                  </div>
                )}
              </SealedItemRevealCard>
            );
          })}
        </div>
      )}
      <ConfirmCloseDialog
        isOpen={confirmDiscardForm}
        title="Discard unsaved note or poem?"
        message="You have written text that has not been saved yet. Discard this draft?"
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

