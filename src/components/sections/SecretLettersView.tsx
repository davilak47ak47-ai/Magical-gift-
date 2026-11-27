import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mail, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import type {
  LetterDesignConfig,
  MagicalEffectType,
  SecretLetterEntry,
  SoundEffectId,
  StickerPlacement,
} from '../../types/gift';
import { DEFAULT_LETTER_DESIGN } from '../../utils/backgroundPresets';
import { createId } from '../../utils/giftLogic';
import { SOUND_EFFECT_OPTIONS, soundSynth } from '../../utils/soundSynth';
import { ConfirmCloseDialog } from '../ConfirmCloseDialog';
import { WaxHeartSeal } from '../LuxuryIcons';
import { SectionFrame } from '../SectionFrame';
import {
  createStickerPlacement,
  InteractiveStickerLayer,
  StickerGalleryPicker,
} from '../StickerGalleryPicker';

interface Props {
  letters: SecretLetterEntry[];
  onSaveLetter: (letter: SecretLetterEntry) => void;
  onDeleteLetter: (id: string) => void;
  onClose: () => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  readOnly?: boolean;
  sfxVolume?: number;
  sfxMuted?: boolean;
}

const ENVELOPE_STYLES: Record<
  LetterDesignConfig['envelopeStyle'],
  { label: string; gradient: string; flapBg: string; border: string; labelColor: string }
> = {
  'wax-rose': {
    label: 'Rose Gold',
    gradient: 'from-[#E9C4C0] via-[#DFB4B0] to-[#C58B86]/80',
    flapBg: 'from-[#F4D9D6] to-[#DFB4B0]',
    border: 'border-[#C58B86]',
    labelColor: 'text-[#653B4A]',
  },
  'royal-navy': {
    label: 'Midnight Navy',
    gradient: 'from-[#1F2747] via-[#27325B] to-[#1A203A]',
    flapBg: 'from-[#2C3866] to-[#1F2747]',
    border: 'border-[#D8B878]',
    labelColor: 'text-[#F4E0AE]',
  },
  'velvet-emerald': {
    label: 'Velvet Emerald',
    gradient: 'from-[#1A3F32] via-[#245242] to-[#153127]',
    flapBg: 'from-[#2B614E] to-[#1A3F32]',
    border: 'border-[#D8B878]',
    labelColor: 'text-[#F4E0AE]',
  },
  'champagne-gold': {
    label: 'Champagne Gold',
    gradient: 'from-[#F8EBD0] via-[#EFD6A7] to-[#D8B46E]',
    flapBg: 'from-[#FFF4DD] to-[#EFD6A7]',
    border: 'border-[#C59B38]',
    labelColor: 'text-[#5A3E15]',
  },
  'blush-silk': {
    label: 'Blush Ivory Silk',
    gradient: 'from-[#FFF8F4] via-[#FCE6EE] to-[#F3D1DF]',
    flapBg: 'from-[#FFFFFF] to-[#FCE6EE]',
    border: 'border-[#D8B878]',
    labelColor: 'text-[#653B4A]',
  },
};

const PAPER_BG: Record<LetterDesignConfig['paperStyle'], string> = {
  parchment: '#FFF9F2',
  'silk-blush': '#FFF3F7',
  'lavender-mist': '#F6F2FF',
  'midnight-star': '#1B1F3B',
};

export const SecretLettersView: React.FC<Props> = ({
  letters,
  onSaveLetter,
  onDeleteLetter,
  onClose,
  triggerEffect,
  readOnly = false,
  sfxVolume = 0.75,
  sfxMuted = false,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [recipient, setRecipient] = useState('');
  const [sender, setSender] = useState('');
  const [body, setBody] = useState('');
  const [sealInitials, setSealInitials] = useState('');
  const [letterStyle, setLetterStyle] = useState<LetterDesignConfig>(DEFAULT_LETTER_DESIGN);
  const [openSound, setOpenSound] = useState<SoundEffectId>('page-unfold');
  const [buttonLabel, setButtonLabel] = useState('');
  const [stickers, setStickers] = useState<StickerPlacement[]>([]);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [confirmDiscardForm, setConfirmDiscardForm] = useState(false);

  const hasUnsavedLetterDraft = Boolean(showForm && (title.trim() || body.trim() || stickers.length > 0));

  const openNew = () => {
    setEditingId(null);
    setTitle('');
    setRecipient('');
    setSender('');
    setBody('');
    setSealInitials('');
    setLetterStyle(DEFAULT_LETTER_DESIGN);
    setOpenSound('page-unfold');
    setButtonLabel('');
    setStickers([]);
    setShowForm(true);
  };

  const openEdit = (letter: SecretLetterEntry) => {
    setEditingId(letter.id);
    setTitle(letter.title);
    setRecipient(letter.recipient);
    setSender(letter.sender);
    setBody(letter.body);
    setSealInitials(letter.sealInitials);
    setLetterStyle(letter.letterStyle ?? DEFAULT_LETTER_DESIGN);
    setOpenSound(letter.openConfig?.soundEffect ?? 'page-unfold');
    setButtonLabel(letter.openConfig?.button?.label ?? '');
    setStickers(letter.stickers ?? []);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !body.trim()) return;
    const saved: SecretLetterEntry = {
      id: editingId ?? createId('ltr'),
      title: title.trim() || 'Sealed Letter',
      recipient: recipient.trim(),
      sender: sender.trim(),
      body: body.trim(),
      dateLabel: new Date().toLocaleDateString(),
      sealInitials: sealInitials.trim().slice(0, 3),
      letterStyle,
      stickers,
      openConfig: {
        animation: 'envelope-unseal',
        soundEffect: openSound,
        soundTiming: 'on-open',
        button: buttonLabel.trim() ? { label: buttonLabel.trim(), icon: 'mail' } : undefined,
      },
    };
    onSaveLetter(saved);
    setShowForm(false);
    setEditingId(null);
    triggerEffect('petals', 50, 10);
  };

  const handleToggleEnvelope = (letter: SecretLetterEntry) => {
    const next = openedId === letter.id ? null : letter.id;
    setOpenedId(next);
    if (next) {
      soundSynth.playEffectSound(
        letter.openConfig?.soundEffect ?? 'page-unfold',
        sfxVolume,
        sfxMuted,
        letter.openConfig?.customAudioUrl || letter.openConfig?.customAudioServerUrl,
      );
      triggerEffect('petals', 50, 15);
      triggerEffect('hearts', 50, 50);
    }
  };

  return (
    <SectionFrame
      section="secret-letters"
      title="Secret Letters & Stationery Studio"
      subtitle="Luxury envelopes sealed with wax—customize paper, fonts, borders, reveal SFX, and draggable stickers."
      onClose={onClose}
      hasUnsavedChanges={hasUnsavedLetterDraft}
      unsavedMessage="You have an unsaved letter draft. Leaving now will discard what you typed."
      onQuickAdd={readOnly ? undefined : openNew}
      quickAddLabel="Write Letter"
      triggerEffect={triggerEffect}
    >
      {!readOnly && showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-8 rounded-3xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 space-y-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
              {editingId ? 'Edit Secret Letter' : 'Compose & Style a Secret Letter'}
            </h2>
            <button
              type="button"
              onClick={() => setShowStickerPicker((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-bg)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--t-gold)]" />
              <span>{showStickerPicker ? 'Hide Stickers' : `Add Stickers (${stickers.length})`}</span>
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ltr-title" className="block text-xs font-medium text-[var(--t-accent)]">
                Envelope Title
              </label>
              <input
                id="ltr-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Open When You Miss Me"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
              />
            </div>
            <div>
              <label htmlFor="ltr-initials" className="block text-xs font-medium text-[var(--t-accent)]">
                Wax Seal Initials (optional)
              </label>
              <input
                id="ltr-initials"
                type="text"
                maxLength={3}
                value={sealInitials}
                onChange={(e) => setSealInitials(e.target.value)}
                placeholder="e.g. A&M"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ltr-recipient" className="block text-xs font-medium text-[var(--t-accent)]">
                To (optional)
              </label>
              <input
                id="ltr-recipient"
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="Recipient name"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
              />
            </div>
            <div>
              <label htmlFor="ltr-sender" className="block text-xs font-medium text-[var(--t-accent)]">
                From (optional)
              </label>
              <input
                id="ltr-sender"
                type="text"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                placeholder="Your name"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3.5 py-2 text-sm text-[var(--t-text)]"
              />
            </div>
          </div>

          {/* Letter Studio Styling Controls */}
          <div className="grid gap-3 rounded-2xl border border-[var(--t-border)] bg-[var(--t-bg)] p-4 sm:grid-cols-4 text-xs">
            <div>
              <label className="block font-medium text-[var(--t-text-muted)]">Envelope Finish</label>
              <select
                value={letterStyle.envelopeStyle}
                onChange={(e) =>
                  setLetterStyle((p) => ({
                    ...p,
                    envelopeStyle: e.target.value as LetterDesignConfig['envelopeStyle'],
                  }))
                }
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5"
              >
                {Object.entries(ENVELOPE_STYLES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-[var(--t-text-muted)]">Paper Theme</label>
              <select
                value={letterStyle.paperStyle}
                onChange={(e) => {
                  const ps = e.target.value as LetterDesignConfig['paperStyle'];
                  setLetterStyle((p) => ({
                    ...p,
                    paperStyle: ps,
                    paperColor: PAPER_BG[ps],
                    textColor: ps === 'midnight-star' ? '#F8EED8' : '#4A2C35',
                  }));
                }}
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5"
              >
                <option value="parchment">Cream Parchment</option>
                <option value="silk-blush">Silk Blush</option>
                <option value="lavender-mist">Lavender Mist</option>
                <option value="midnight-star">Midnight Star</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-[var(--t-text-muted)]">Border Frame</label>
              <select
                value={letterStyle.borderStyle}
                onChange={(e) =>
                  setLetterStyle((p) => ({
                    ...p,
                    borderStyle: e.target.value as LetterDesignConfig['borderStyle'],
                  }))
                }
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5"
              >
                <option value="gold-filigree">Gold Filigree</option>
                <option value="double-line">Double Classic Frame</option>
                <option value="floral">Rose Border</option>
                <option value="none">Clean Minimal</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-[var(--t-text-muted)]">Typography &amp; Alignment</label>
              <div className="mt-1 flex gap-1.5">
                <select
                  value={letterStyle.fontFamily}
                  onChange={(e) =>
                    setLetterStyle((p) => ({
                      ...p,
                      fontFamily: e.target.value as LetterDesignConfig['fontFamily'],
                    }))
                  }
                  className="flex-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-1.5"
                >
                  <option value="serif">Serif Script</option>
                  <option value="sans">Modern Sans</option>
                  <option value="mono">Typewriter</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setLetterStyle((p) => ({
                      ...p,
                      textAlign: p.textAlign === 'center' ? 'left' : 'center',
                    }))
                  }
                  className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 font-medium"
                >
                  {letterStyle.textAlign === 'center' ? 'Center' : 'Left'}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-medium text-[var(--t-text-muted)]">Open Sound Effect</label>
              <select
                value={openSound}
                onChange={(e) => {
                  const s = e.target.value as SoundEffectId;
                  setOpenSound(s);
                  soundSynth.playEffectSound(s, sfxVolume, sfxMuted);
                }}
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5"
              >
                {SOUND_EFFECT_OPTIONS.filter((o) => o.id !== 'custom').map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-[var(--t-text-muted)]">Open Button Text</label>
              <input
                type="text"
                value={buttonLabel}
                onChange={(e) => setButtonLabel(e.target.value)}
                placeholder="Break Seal & Open Letter"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5"
              />
            </div>

            <div>
              <label className="block font-medium text-[var(--t-text-muted)]">Paper &amp; Ink Colors</label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="color"
                  title="Paper color"
                  value={letterStyle.paperColor}
                  onChange={(e) => setLetterStyle((p) => ({ ...p, paperColor: e.target.value }))}
                  className="h-7 w-9 cursor-pointer rounded border border-[var(--t-border)]"
                />
                <input
                  type="color"
                  title="Text color"
                  value={letterStyle.textColor}
                  onChange={(e) => setLetterStyle((p) => ({ ...p, textColor: e.target.value }))}
                  className="h-7 w-9 cursor-pointer rounded border border-[var(--t-border)]"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-[var(--t-text-muted)]">Font Size</label>
              <select
                value={letterStyle.fontSize}
                onChange={(e) =>
                  setLetterStyle((p) => ({ ...p, fontSize: e.target.value as LetterDesignConfig['fontSize'] }))
                }
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5"
              >
                <option value="sm">Delicate</option>
                <option value="md">Classic</option>
                <option value="lg">Bold keepsake</option>
              </select>
            </div>
          </div>

          {showStickerPicker && (
            <StickerGalleryPicker
              onClose={() => setShowStickerPicker(false)}
              onSelectSticker={(stickerId) =>
                setStickers((prev) => [...prev, createStickerPlacement(stickerId, prev.length)])
              }
            />
          )}

          {/* Live Draggable Stationery Preview */}
          <div className="relative">
            <label htmlFor="ltr-body" className="block text-xs font-medium text-[var(--t-accent)] mb-1">
              Letter Content {stickers.length > 0 && '· Drag, resize or rotate placed stickers directly on paper'}
            </label>
            <div
              style={{ backgroundColor: letterStyle.paperColor }}
              className={`relative overflow-hidden rounded-2xl p-4 ${
                letterStyle.borderStyle === 'double-line'
                  ? 'border-4 border-double border-[#D8B878]'
                  : letterStyle.borderStyle === 'floral'
                    ? 'border-2 border-[#C58B86]'
                    : letterStyle.borderStyle === 'none'
                      ? 'border border-[var(--t-border)]'
                      : 'border border-[#D8B878]/75'
              }`}
            >
              <InteractiveStickerLayer
                stickers={stickers}
                editable
                onChange={setStickers}
              />
              <textarea
                id="ltr-body"
                rows={6}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                style={{
                  color: letterStyle.textColor,
                  textAlign: letterStyle.textAlign,
                }}
                placeholder="Write your heartfelt letter here..."
                className={`relative z-10 w-full bg-transparent focus:outline-none ${
                  letterStyle.fontFamily === 'mono'
                    ? 'font-mono'
                    : letterStyle.fontFamily === 'sans'
                      ? 'font-sans'
                      : 'font-serif italic'
                } ${
                  letterStyle.fontSize === 'sm'
                    ? 'text-sm'
                    : letterStyle.fontSize === 'lg'
                      ? 'text-xl'
                      : 'text-base'
                }`}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                if (hasUnsavedLetterDraft) {
                  setConfirmDiscardForm(true);
                } else {
                  setShowForm(false);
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
              Seal Letter
            </button>
          </div>
        </form>
      )}

      {letters.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)]/70 px-6 py-16 text-center">
          <WaxHeartSeal className="h-14 w-14 opacity-90" />
          <h3 className="mt-4 font-serif text-2xl font-semibold text-[var(--t-accent)]">
            No secret letters sealed yet
          </h3>
          <p className="mt-1 max-w-md text-sm text-[var(--t-text-muted)]">
            {readOnly
              ? 'No secret letters have been sealed for this keepsake yet.'
              : 'All letters remain empty initially. Write and customize your own envelope, paper, fonts, and stickers.'}
          </p>
          {!readOnly && (
            <button
              type="button"
              onClick={openNew}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-4 py-2.5 text-xs font-medium text-[var(--t-accent-contrast)] hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Write First Letter</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {letters.map((letter) => {
            const isOpen = openedId === letter.id;
            const lStyle = letter.letterStyle ?? DEFAULT_LETTER_DESIGN;
            const envStyle = ENVELOPE_STYLES[lStyle.envelopeStyle] ?? ENVELOPE_STYLES['wax-rose'];

            return (
              <article
                key={letter.id}
                className="vellum-card relative flex flex-col rounded-3xl p-6 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[var(--t-secondary)]">{letter.dateLabel}</p>
                    <h3 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                      {letter.title}
                    </h3>
                  </div>
                  {!readOnly && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(letter)}
                        aria-label={`Edit letter ${letter.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLetter(letter.id)}
                        aria-label={`Delete letter ${letter.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-secondary)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Styled Envelope with Animated Flap & Wax Seal */}
                <div className="perspective-1000 mt-5">
                  <button
                    type="button"
                    onClick={() => handleToggleEnvelope(letter)}
                    aria-expanded={isOpen}
                    className={`relative flex w-full flex-col items-center justify-center overflow-hidden rounded-2xl border ${envStyle.border} bg-gradient-to-br ${envStyle.gradient} px-6 py-8 text-center shadow-inner transition hover:brightness-[1.03]`}
                  >
                    <motion.div
                      animate={isOpen ? { rotateX: 165, opacity: 0.45 } : { rotateX: 0, opacity: 1 }}
                      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                      className={`pointer-events-none absolute inset-x-0 top-0 h-14 origin-top border-b border-[#D8B878]/60 bg-gradient-to-b ${envStyle.flapBg}`}
                    />

                    <div className="relative z-10 flex flex-col items-center">
                      <WaxHeartSeal className="h-14 w-14 drop-shadow" initials={letter.sealInitials} />
                      <span className={`mt-2 inline-flex items-center gap-1.5 text-xs font-semibold ${envStyle.labelColor}`}>
                        <Mail className="h-3.5 w-3.5" />
                        <span>
                          {isOpen
                            ? 'Close Envelope'
                            : letter.openConfig?.button?.label?.trim() || 'Break Seal & Open Letter'}
                        </span>
                      </span>
                    </div>
                  </button>
                </div>

                {/* Styled Stationery Paper Unfurl with Attached Stickers */}
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -14, scaleY: 0.92 }}
                      animate={{ opacity: 1, y: 0, scaleY: 1 }}
                      exit={{ opacity: 0, y: -10, scaleY: 0.92 }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      style={{ backgroundColor: lStyle.paperColor }}
                      className={`relative mt-4 origin-top overflow-hidden rounded-2xl p-6 shadow-sm ${
                        lStyle.borderStyle === 'double-line'
                          ? 'border-4 border-double border-[#D8B878]'
                          : lStyle.borderStyle === 'floral'
                            ? 'border-2 border-[#C58B86]'
                            : lStyle.borderStyle === 'none'
                              ? 'border border-[var(--t-border)]'
                              : 'border border-[#D8B878]/60'
                      }`}
                    >
                      <InteractiveStickerLayer stickers={letter.stickers ?? []} />
                      <div className="relative z-20 mb-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setOpenedId(null)}
                          aria-label={`Close letter ${letter.title}`}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#D8B878]/60 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-[#653B4A] hover:bg-white"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Close Letter</span>
                        </button>
                      </div>
                      <div
                        style={{ color: lStyle.textColor, textAlign: lStyle.textAlign }}
                        className="relative z-20"
                      >
                        {letter.recipient && (
                          <p className="font-serif text-xl italic opacity-90">
                            Dear {letter.recipient},
                          </p>
                        )}
                        <p
                          className={`mt-3 whitespace-pre-wrap leading-relaxed ${
                            lStyle.fontFamily === 'mono'
                              ? 'font-mono'
                              : lStyle.fontFamily === 'sans'
                                ? 'font-sans'
                                : 'font-serif italic'
                          } ${
                            lStyle.fontSize === 'sm'
                              ? 'text-base'
                              : lStyle.fontSize === 'lg'
                                ? 'text-2xl'
                                : 'text-xl'
                          }`}
                        >
                          {letter.body}
                        </p>
                        {letter.sender && (
                          <p className="mt-5 text-right font-serif text-xl italic font-semibold opacity-95">
                            — {letter.sender}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmCloseDialog
        isOpen={confirmDiscardForm}
        title="Discard unsaved letter?"
        message="You have typed a secret letter that has not been sealed yet. Closing will discard your draft."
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
