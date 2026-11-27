import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Archive, Box, Check, Maximize2, Palette, Pencil, Video, X } from 'lucide-react';
import type { GiftBox3DConfig, MagicalEffectType, ThemeId, WelcomeSettings } from '../types/gift';
import { DEFAULT_GIFT_3D_CONFIG } from '../utils/backgroundPresets';
import { isServerMediaPath } from '../utils/giftLogic';
import { mediaCoordinator, useMediaPlaybackSync } from '../utils/mediaCoordinator';
import { getLocalVideoBlob, LOCAL_INTRO_VIDEO_IDB_KEY, LOCAL_INTRO_VIDEO_MARKER } from '../utils/mediaDb';
import { soundSynth } from '../utils/soundSynth';
import { ConfirmCloseDialog } from './ConfirmCloseDialog';
import { BotanicalRose } from './LuxuryIcons';
import { ThemeCornerOrnament } from './ThemeDecorations';
import { MagicalGift3DCanvas } from './three/MagicalGift3DCanvas';

interface Props {
  theme: ThemeId;
  welcome: WelcomeSettings;
  giftBox3D?: GiftBox3DConfig;
  sfxVolume?: number;
  sfxMuted?: boolean;
  onUpdateWelcome: (next: WelcomeSettings) => void;
  onEnterMain: () => void;
  onOpenThemeSwitcher: () => void;
  onOpenCustomizationStudio?: () => void;
  onOpenFullscreenCinema?: () => void;
  hasCinematicScene?: boolean;
  fogEnabled?: boolean;
  fogIntensity?: number;
  onOpenBackup?: () => void;
  onOpenSurpriseStart?: () => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  onGiftRevealSound: () => void;
  readOnly?: boolean;
  lightweightMode?: boolean;
}

const AMBIENT_STARS = [
  { left: '12%', top: '18%', delay: 0 },
  { left: '84%', top: '16%', delay: 0.7 },
  { left: '18%', top: '78%', delay: 1.1 },
  { left: '86%', top: '76%', delay: 0.4 },
  { left: '34%', top: '12%', delay: 1.4 },
  { left: '68%', top: '84%', delay: 0.9 },
];

export const WelcomeScreen: React.FC<Props> = ({
  theme,
  welcome,
  giftBox3D = DEFAULT_GIFT_3D_CONFIG,
  sfxVolume = 0.75,
  sfxMuted = false,
  onUpdateWelcome,
  onEnterMain,
  onOpenThemeSwitcher,
  onOpenCustomizationStudio,
  onOpenFullscreenCinema,
  hasCinematicScene = false,
  fogEnabled = false,
  fogIntensity = 0.45,
  onOpenBackup,
  onOpenSurpriseStart,
  triggerEffect,
  onGiftRevealSound,
  readOnly = false,
  lightweightMode = false,
}) => {
  const [isOpening, setIsOpening] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDiscardEdit, setConfirmDiscardEdit] = useState(false);
  const [draftTitle, setDraftTitle] = useState(welcome.title);
  const [draftSubtitle, setDraftSubtitle] = useState(welcome.subtitle);
  const [draftRecipient, setDraftRecipient] = useState(welcome.recipientName ?? '');
  const [draftCreator, setDraftCreator] = useState(welcome.creatorName ?? '');
  const [hydratedIntroVideoUrl, setHydratedIntroVideoUrl] = useState('');
  const introVideoElRef = useRef<HTMLVideoElement | null>(null);

  useMediaPlaybackSync('welcome-intro-video', introVideoElRef);

  const isEditDirty =
    isEditing &&
    (draftTitle !== welcome.title ||
      draftSubtitle !== welcome.subtitle ||
      draftRecipient !== (welcome.recipientName ?? '') ||
      draftCreator !== (welcome.creatorName ?? ''));

  const introCfg = welcome.introVideo;
  const resolvedIntroUrl =
    (introCfg?.serverUrl && isServerMediaPath(introCfg.serverUrl) ? introCfg.serverUrl : '') ||
    hydratedIntroVideoUrl ||
    (introCfg?.url && introCfg.url !== LOCAL_INTRO_VIDEO_MARKER ? introCfg.url : '');

  useEffect(() => {
    let active = true;
    let objUrl = '';
    const loadIntroVideo = async () => {
      if (
        !introCfg?.enabled ||
        (introCfg.serverUrl && isServerMediaPath(introCfg.serverUrl)) ||
        (!introCfg.hasLocalBlob && introCfg.url !== LOCAL_INTRO_VIDEO_MARKER)
      ) {
        setHydratedIntroVideoUrl('');
        return;
      }
      const blob = await getLocalVideoBlob(LOCAL_INTRO_VIDEO_IDB_KEY);
      if (blob && active) {
        objUrl = URL.createObjectURL(blob);
        setHydratedIntroVideoUrl(objUrl);
      }
    };
    void loadIntroVideo();
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [introCfg?.enabled, introCfg?.hasLocalBlob, introCfg?.serverUrl, introCfg?.url]);

  const handleOpenSurprise = () => {
    if (isOpening) return;
    setIsOpening(true);
    if (giftBox3D.openSound && giftBox3D.openSound !== 'none') {
      soundSynth.playEffectSound(giftBox3D.openSound, sfxVolume, sfxMuted);
    } else {
      onGiftRevealSound();
    }
    onOpenSurpriseStart?.();
    triggerEffect('light', 50, 48);
    (giftBox3D.revealParticles?.length ? giftBox3D.revealParticles : (['balloons', 'hearts', 'sparkles'] as MagicalEffectType[])).forEach(
      (particle, idx) => {
        window.setTimeout(() => {
          triggerEffect(particle, 25 + idx * 18, 42);
        }, idx * 75);
      },
    );
    window.setTimeout(() => {
      onEnterMain();
    }, 650);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateWelcome({
      ...welcome,
      title: draftTitle.trim() || 'The Magical Gift',
      subtitle: draftSubtitle.trim(),
      recipientName: draftRecipient.trim(),
      creatorName: draftCreator.trim(),
    });
    setIsEditing(false);
    triggerEffect('sparkles', 50, 32);
  };

  return (
    <motion.section
      data-testid="welcome-screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.02, transition: { duration: 0.28, ease: 'easeInOut' } }}
      className="luxury-damask-bg relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden px-4 py-12 sm:px-8"
    >
      {/* Ambient Glowing Lights */}
      <div
        style={{ backgroundColor: 'var(--t-surface-soft)' }}
        className="pointer-events-none absolute left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        aria-hidden="true"
      />

      <ConfirmCloseDialog
        open={confirmDiscardEdit}
        title="Discard Welcome Text Changes?"
        message="You have unsaved changes to your welcome title or message. Discard them?"
        onConfirm={() => {
          setConfirmDiscardEdit(false);
          setIsEditing(false);
        }}
        onCancel={() => setConfirmDiscardEdit(false)}
      />

      {/* Animated Golden Stars */}
      {AMBIENT_STARS.map((star, idx) => (
        <motion.div
          key={idx}
          style={{ left: star.left, top: star.top, color: 'var(--t-gold)' }}
          animate={lightweightMode ? undefined : { opacity: [0.3, 1, 0.3], scale: [0.85, 1.2, 0.85] }}
          transition={lightweightMode ? undefined : { duration: 3, delay: star.delay, repeat: Infinity }}
          className="pointer-events-none absolute"
          aria-hidden="true"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2L14.3 9.2L22 12L14.3 14.8L12 22L9.7 14.8L2 12L9.7 9.2L12 2Z" />
          </svg>
        </motion.div>
      ))}

      {/* Floating Roses */}
      <motion.div
        animate={lightweightMode ? undefined : { y: [-8, 8, -8], rotate: [-4, 4, -4] }}
        transition={lightweightMode ? undefined : { duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute left-[8%] top-[24%] hidden sm:block"
        aria-hidden="true"
      >
        <BotanicalRose className="h-16 w-16 opacity-80" />
      </motion.div>
      <motion.div
        animate={lightweightMode ? undefined : { y: [8, -8, 8], rotate: [5, -5, 5] }}
        transition={lightweightMode ? undefined : { duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute right-[8%] bottom-[22%] hidden sm:block"
        aria-hidden="true"
      >
        <BotanicalRose className="h-16 w-16 opacity-80" />
      </motion.div>

      {/* Main Invitation Frame */}
      <div className="vellum-card relative z-10 flex w-full max-w-2xl flex-col items-center rounded-3xl px-6 py-10 text-center sm:px-12 sm:py-14">
        <ThemeCornerOrnament
          theme={theme}
          className="pointer-events-none absolute left-3 top-3 h-7 w-7 sm:left-4 sm:top-4 sm:h-9 sm:w-9"
        />
        <ThemeCornerOrnament
          theme={theme}
          className="pointer-events-none absolute right-3 top-3 h-7 w-7 rotate-90 sm:right-4 sm:top-4 sm:h-9 sm:w-9"
        />
        <ThemeCornerOrnament
          theme={theme}
          className="pointer-events-none absolute bottom-3 left-3 h-7 w-7 -rotate-90 sm:bottom-4 sm:left-4 sm:h-9 sm:w-9"
        />
        <ThemeCornerOrnament
          theme={theme}
          className="pointer-events-none absolute bottom-3 right-3 h-7 w-7 rotate-180 sm:bottom-4 sm:right-4 sm:h-9 sm:w-9"
        />

        {/* Top Utility Controls: Edit Welcome & Switch Theme & Backup */}
        <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (isEditing && isEditDirty) {
                    setConfirmDiscardEdit(true);
                    return;
                  }
                  setDraftTitle(welcome.title);
                  setDraftSubtitle(welcome.subtitle);
                  setDraftRecipient(welcome.recipientName ?? '');
                  setDraftCreator(welcome.creatorName ?? '');
                  setIsEditing((prev) => !prev);
                }}
                aria-label="Edit welcome title and subtitle"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--t-accent)] transition hover:border-[var(--t-gold)] focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
              >
                <Pencil className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                <span>{isEditing ? 'Cancel Editing' : 'Edit Welcome Text'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenThemeSwitcher}
                aria-label="Choose theme"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--t-accent)] transition hover:border-[var(--t-gold)] focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
              >
                <Palette className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                <span>Themes</span>
              </button>

              {onOpenCustomizationStudio && (
                <button
                  type="button"
                  data-testid="welcome-3d-studio-btn"
                  onClick={onOpenCustomizationStudio}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--t-accent)] transition hover:border-[var(--t-gold)] focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
                >
                  <Box className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                  <span>3D &amp; Effects Studio</span>
                </button>
              )}
            </>
          )}
          {onOpenBackup && (
            <button
              type="button"
              data-testid="welcome-backup-btn"
              onClick={onOpenBackup}
              aria-label="Backup keepsake"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--t-accent)] transition hover:border-[var(--t-gold)] focus-visible:outline-2 focus-visible:outline-[var(--t-accent)]"
            >
              <Archive className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
              <span>Backup</span>
            </button>
          )}
        </div>

        {!readOnly && isEditing ? (
          <form onSubmit={handleSaveEdit} className="mb-8 w-full max-w-md space-y-3 text-left">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="welcome-recipient-input" className="block text-xs font-medium text-[var(--t-accent)]">
                  Recipient&apos;s Name
                </label>
                <input
                  id="welcome-recipient-input"
                  type="text"
                  value={draftRecipient}
                  onChange={(e) => setDraftRecipient(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-white px-3.5 py-2 text-sm text-[#46353B] focus:border-[var(--t-gold)] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="welcome-creator-input" className="block text-xs font-medium text-[var(--t-accent)]">
                  Your Name
                </label>
                <input
                  id="welcome-creator-input"
                  type="text"
                  value={draftCreator}
                  onChange={(e) => setDraftCreator(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-white px-3.5 py-2 text-sm text-[#46353B] focus:border-[var(--t-gold)] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label htmlFor="welcome-title-input" className="block text-xs font-medium text-[var(--t-accent)]">
                Welcome Title
              </label>
              <input
                id="welcome-title-input"
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Enter welcome title"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-white px-3.5 py-2 text-sm text-[#46353B] focus:border-[var(--t-gold)] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="welcome-subtitle-input" className="block text-xs font-medium text-[var(--t-accent)]">
                Welcome Subtitle
              </label>
              <textarea
                id="welcome-subtitle-input"
                rows={2}
                value={draftSubtitle}
                onChange={(e) => setDraftSubtitle(e.target.value)}
                placeholder="Write your own personal subtitle"
                className="mt-1 w-full rounded-xl border border-[var(--t-border)] bg-white px-3.5 py-2 text-sm text-[#46353B] focus:border-[var(--t-gold)] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isEditDirty) {
                    setConfirmDiscardEdit(true);
                    return;
                  }
                  setIsEditing(false);
                }}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--t-border)] px-3 py-1.5 text-xs font-medium text-[var(--t-text)]"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[var(--t-accent)] px-4 py-1.5 text-xs font-medium text-[var(--t-accent-contrast)]"
              >
                <Check className="h-3.5 w-3.5" />
                Save Text
              </button>
            </div>
          </form>
        ) : (
          <div className="mb-4 max-w-xl">
            {(welcome.recipientName?.trim() || welcome.creatorName?.trim()) && (
              <p className="mb-2 text-xs font-medium tracking-[0.18em] uppercase text-[var(--t-secondary)]">
                {welcome.recipientName?.trim() ? `For ${welcome.recipientName.trim()}` : ''}
                {welcome.recipientName?.trim() && welcome.creatorName?.trim() ? ' · ' : ''}
                {welcome.creatorName?.trim() ? `From ${welcome.creatorName.trim()}` : ''}
              </p>
            )}
            {welcome.purpose?.trim() && (
              <p className="mb-2 font-serif text-sm italic font-medium text-[var(--t-accent)] opacity-85">
                {welcome.purpose.trim()}
              </p>
            )}
            <h1 className="font-serif text-4xl font-semibold tracking-tight text-[var(--t-accent)] sm:text-5xl">
              {welcome.title}
            </h1>
            {welcome.subtitle && (
              <p className="mt-3 text-base leading-relaxed text-[var(--t-text-muted)] sm:text-lg">
                {welcome.subtitle}
              </p>
            )}
            {welcome.coverImageUrl?.trim() && (
              <div className="mx-auto mt-5 max-w-sm overflow-hidden rounded-2xl border border-[var(--t-gold)]/60 bg-[var(--t-surface)] shadow-sm">
                <img
                  src={welcome.coverImageUrl}
                  alt={welcome.title || 'Gift cover'}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="max-h-44 w-full object-cover"
                />
              </div>
            )}
            {introCfg?.enabled && resolvedIntroUrl && (
              <div
                className={`relative mx-auto mt-5 max-w-sm overflow-hidden bg-black shadow-lg ${
                  introCfg.frameStyle === 'gold-luxury'
                    ? 'rounded-2xl border-2 border-[#D8B878] p-1 bg-gradient-to-br from-[#D8B878]/30 to-[#653B4A]/40'
                    : introCfg.frameStyle === 'romantic-rose'
                      ? 'rounded-2xl border-2 border-rose-300 shadow-rose-500/20'
                      : introCfg.frameStyle === 'polaroid'
                        ? 'rounded-xl border-4 border-[#FFF9F2] bg-[#FFF9F2] pb-6'
                        : 'rounded-2xl border border-[var(--t-border)]'
                }`}
              >
                <div className="mb-1 flex items-center justify-between px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                  <span className="inline-flex items-center gap-1">
                    <Video className="h-3 w-3" />
                    <span>Personal Video Greeting</span>
                  </span>
                </div>
                <video
                  ref={introVideoElRef}
                  src={resolvedIntroUrl}
                  controls
                  playsInline
                  onPlay={() => mediaCoordinator.notifyPlay('welcome-intro-video')}
                  onLoadedMetadata={(e) => {
                    if (introCfg.trimStartSec && introCfg.trimStartSec > 0) {
                      e.currentTarget.currentTime = introCfg.trimStartSec;
                    }
                  }}
                  onTimeUpdate={(e) => {
                    if (
                      introCfg.trimEndSec &&
                      introCfg.trimEndSec > 0 &&
                      e.currentTarget.currentTime >= introCfg.trimEndSec
                    ) {
                      e.currentTarget.pause();
                      e.currentTarget.currentTime = introCfg.trimStartSec || 0;
                    }
                  }}
                  className="max-h-52 w-full rounded-xl bg-black object-contain"
                />
                {introCfg.captionOverlay && (
                  <p className="mt-1.5 px-2 pb-1 text-center font-serif text-xs italic text-[#FFF9F2]">
                    {introCfg.captionOverlay}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Center Interactive Three.js 3D Gift Box */}
        <div className="relative my-2 w-full max-w-md">
          <MagicalGift3DCanvas
            config={{
              ...giftBox3D,
              lightweightMode: Boolean(lightweightMode || giftBox3D.lightweightMode),
            }}
            fogEnabled={fogEnabled}
            fogIntensity={fogIntensity}
            opened={isOpening}
            onOpenGift={handleOpenSurprise}
            heightClassName="h-[240px] sm:h-[275px]"
          />
        </div>

        {/* Primary Action CTA */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <motion.button
            type="button"
            data-testid="welcome-open-gift-btn"
            onClick={handleOpenSurprise}
            disabled={isOpening}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="inline-flex items-center gap-2.5 rounded-full border border-[var(--t-gold)] bg-[var(--t-accent)] px-8 py-4 text-sm font-semibold tracking-wider text-[var(--t-accent-contrast)] shadow-lg transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--t-accent)] disabled:opacity-80"
          >
            <span>
              {isOpening
                ? 'OPENING YOUR SURPRISE...'
                : `${(giftBox3D.openButtonLabel || 'OPEN YOUR SURPRISE').toUpperCase()} 🎁`}
            </span>
          </motion.button>

          {onOpenFullscreenCinema && (
            <button
              type="button"
              data-testid="welcome-fullscreen-cinema-btn"
              onClick={onOpenFullscreenCinema}
              className={`inline-flex items-center gap-2 rounded-full border px-5 py-3.5 text-xs font-semibold tracking-wide transition focus-visible:outline-2 focus-visible:outline-[var(--t-accent)] ${
                hasCinematicScene
                  ? 'border-[var(--t-gold)] bg-[var(--t-surface-soft)] text-[var(--t-accent)] shadow-sm hover:opacity-90'
                  : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-accent)] hover:border-[var(--t-gold)]'
              }`}
            >
              <Maximize2 className="h-4 w-4 text-[var(--t-gold)]" />
              <span>Enter Full-Screen 3D Cinema ✨</span>
            </button>
          )}
        </div>
      </div>
    </motion.section>
  );
};
