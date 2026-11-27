import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Gift,
  HardDriveDownload,
  Heart,
  Mail,
  Maximize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { GiftStoreState, MagicalEffectType, PhotoEntry, SoundSettings } from '../types/gift';
import {
  describeStepItem,
  isServerMediaPath,
  syncSurpriseSteps,
} from '../utils/giftLogic';
import { mediaCoordinator, useMediaPlaybackSync } from '../utils/mediaCoordinator';
import { getLocalAudioBlob, getLocalVideoBlob } from '../utils/mediaDb';
import { DEFAULT_CHAT_EXPERIENCE } from '../utils/backgroundPresets';
import { soundSynth } from '../utils/soundSynth';
import { ChatRoomView } from './ChatRoomView';
import { BotanicalRose, GoldenHeartCrest, WaxHeartSeal } from './LuxuryIcons';
import { SealedItemRevealCard } from './SealedItemRevealCard';
import { InteractiveStickerLayer } from './StickerGalleryPicker';
import { UniversalMediaPlayer } from './UniversalMediaPlayer';

const StepSyncedVideo: React.FC<{
  sourceId: string;
  src: string;
  onPlayNotify?: () => void;
  onError: () => void;
  className?: string;
}> = ({ sourceId, src, onPlayNotify, onError, className }) => {
  const ref = useRef<HTMLVideoElement | null>(null);
  useMediaPlaybackSync(sourceId, ref);
  return (
    <video
      ref={ref}
      src={src}
      controls
      playsInline
      onPlay={() => {
        mediaCoordinator.notifyPlay(sourceId);
        onPlayNotify?.();
      }}
      onError={onError}
      className={className}
    />
  );
};

const StepSyncedAudio: React.FC<{
  sourceId: string;
  src: string;
  onPlayNotify?: () => void;
  className?: string;
}> = ({ sourceId, src, onPlayNotify, className }) => {
  const ref = useRef<HTMLAudioElement | null>(null);
  useMediaPlaybackSync(sourceId, ref);
  return (
    <audio
      ref={ref}
      src={src}
      controls
      onPlay={() => {
        mediaCoordinator.notifyPlay(sourceId);
        onPlayNotify?.();
      }}
      className={className}
    />
  );
};

const StepSyncedYouTubeFrame: React.FC<{
  sourceId: string;
  src: string;
  title: string;
  onLoadNotify?: () => void;
  className?: string;
}> = ({ sourceId, src, title, onLoadNotify, className }) => {
  const ref = useRef<HTMLIFrameElement | null>(null);
  useMediaPlaybackSync(sourceId, undefined, () => {
    ref.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
      '*',
    );
  });
  return (
    <iframe
      ref={ref}
      src={src}
      title={title}
      referrerPolicy="strict-origin-when-cross-origin"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      onLoad={() => onLoadNotify?.()}
      className={className}
    />
  );
};

interface Props {
  store: GiftStoreState;
  onClose: () => void;
  onReplay: () => void;
  onOpenBackup: () => void;
  onOpenResponseModal: () => void;
  onOpenLightbox: (photos: PhotoEntry[], index: number) => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  onGiftRevealSound: () => void;
  sound: SoundSettings;
  onUpdateSound: (patch: Partial<SoundSettings>) => void;
  autoplayBlocked?: boolean;
  onManualPlayMusic?: () => void;
  onMediaPlaybackStart?: () => void;
  hasSentResponse?: boolean;
  readOnly?: boolean;
  lightweightMode?: boolean;
}

export const StepByStepSurpriseView: React.FC<Props> = ({
  store,
  onClose,
  onReplay,
  onOpenBackup,
  onOpenResponseModal,
  onOpenLightbox,
  triggerEffect,
  onGiftRevealSound,
  sound,
  onUpdateSound,
  autoplayBlocked = false,
  onManualPlayMusic,
  onMediaPlaybackStart,
  hasSentResponse = false,
  readOnly = true,
  lightweightMode = false,
}) => {
  const activeSteps = useMemo(
    () =>
      syncSurpriseSteps(store).filter(
        (step) => step.enabled && Boolean(describeStepItem(store, step)),
      ),
    [store],
  );

  // stepIndex 0..(activeSteps.length - 1) are content items; stepIndex === activeSteps.length is Final Screen
  const [stepIndex, setStepIndex] = useState(0);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});
  const [openedGifts, setOpenedGifts] = useState<Record<string, boolean>>({});
  const [openedLetters, setOpenedLetters] = useState<Record<string, boolean>>({});
  const [finaleOpened, setFinaleOpened] = useState(false);

  // Per-step local media hydration (for creator previewing local uploads)
  const [hydratedUrls, setHydratedUrls] = useState<Record<string, string>>({});
  const [hydratedMimes, setHydratedMimes] = useState<Record<string, string>>({});
  const hydratedRef = useRef<Record<string, string>>({});
  hydratedRef.current = hydratedUrls;

  // Step audio transport state
  const stepAudioRef = useRef<HTMLAudioElement | null>(null);
  const [stepAudioPlaying, setStepAudioPlaying] = useState(false);
  const [stepVideoError, setStepVideoError] = useState('');
  const [stepAudioError, setStepAudioError] = useState('');

  useMediaPlaybackSync('step-audio', stepAudioRef, () => setStepAudioPlaying(false));

  useEffect(() => {
    if (stepIndex > activeSteps.length) {
      setStepIndex(activeSteps.length);
    }
  }, [activeSteps.length, stepIndex]);

  useEffect(() => {
    setStepAudioPlaying(false);
    setStepVideoError('');
    setStepAudioError('');
    if (stepAudioRef.current) {
      stepAudioRef.current.pause();
      stepAudioRef.current.currentTime = 0;
    }
  }, [stepIndex]);

  useEffect(() => {
    return () => {
      Object.values(hydratedRef.current).forEach((u) => {
        if (u.startsWith('blob:')) URL.revokeObjectURL(u);
      });
    };
  }, []);

  const currentStep = stepIndex < activeSteps.length ? activeSteps[stepIndex] : null;
  const isFinalScreen = stepIndex >= activeSteps.length;
  const totalStepsCount = activeSteps.length + 1;
  const progressPct = Math.round(((stepIndex + 1) / Math.max(1, totalStepsCount)) * 100);
  const sfxVol = sound.sfxVolume ?? 0.75;
  const sfxMuted = sound.muted;

  // Hydrate current local video/track from IDB if needed
  useEffect(() => {
    if (!currentStep) return;
    let cancelled = false;

    const hydrateCurrent = async () => {
      if (currentStep.kind === 'video') {
        const vid = store.videos.find((v) => v.id === currentStep.targetId);
        if (
          vid &&
          (vid.sourceType === 'local' || vid.hasLocalBlob) &&
          !vid.serverUrl &&
          !isServerMediaPath(vid.url) &&
          !hydratedRef.current[`vid:${vid.id}`]
        ) {
          const blob = await getLocalVideoBlob(vid.id);
          if (!cancelled && blob) {
            const url = URL.createObjectURL(blob);
            setHydratedUrls((prev) => ({ ...prev, [`vid:${vid.id}`]: url }));
          }
        }
      } else if (currentStep.kind === 'track') {
        const trk = store.tracks.find((t) => t.id === currentStep.targetId);
        if (
          trk &&
          (trk.sourceType === 'local' || trk.hasLocalBlob) &&
          !trk.serverUrl &&
          !isServerMediaPath(trk.audioUrl) &&
          !hydratedRef.current[`trk:${trk.id}`]
        ) {
          const blob = await getLocalAudioBlob(trk.id);
          if (!cancelled && blob) {
            const url = URL.createObjectURL(blob);
            setHydratedUrls((prev) => ({ ...prev, [`trk:${trk.id}`]: url }));
          }
        }
      } else if (currentStep.kind === 'custom-section') {
        const sec = (store.customSections ?? []).find((s) => s.id === currentStep.targetId);
        if (!sec) return;
        for (const it of sec.items) {
          if (
            (it.itemType === 'video' || it.itemType === 'track' || it.itemType === 'funny') &&
            it.sourceType === 'local' &&
            !it.serverUrl &&
            !(it.url && isServerMediaPath(it.url)) &&
            !hydratedRef.current[`csi:${it.id}`]
          ) {
            const blob =
              it.itemType === 'video'
                ? await getLocalVideoBlob(it.id)
                : it.itemType === 'track'
                  ? await getLocalAudioBlob(it.id)
                  : (await getLocalAudioBlob(it.id)) || (await getLocalVideoBlob(it.id));
            if (!cancelled && blob) {
              const url = URL.createObjectURL(blob);
              setHydratedUrls((prev) => ({ ...prev, [`csi:${it.id}`]: url }));
              if (blob.type) {
                setHydratedMimes((prev) => ({ ...prev, [`csi:${it.id}`]: blob.type }));
              }
            }
          }
        }
      }
    };

    void hydrateCurrent();
    return () => {
      cancelled = true;
    };
  }, [currentStep, store.videos, store.tracks, store.customSections]);

  const handleNext = () => {
    if (stepIndex < activeSteps.length) {
      setStepIndex((i) => Math.min(activeSteps.length, i + 1));
      triggerEffect('sparkles', 65, 25);
    }
  };

  const handleBack = () => {
    if (stepIndex > 0) {
      setStepIndex((i) => Math.max(0, i - 1));
    }
  };

  const renderStepStage = () => {
    if (isFinalScreen || !currentStep) {
      return (
        <div className="vellum-card relative overflow-hidden rounded-3xl px-6 py-10 text-center shadow-xl sm:px-12 sm:py-12">
          <div className="relative mx-auto flex max-w-md items-center justify-center gap-4">
            <motion.div
              animate={lightweightMode ? undefined : { rotate: [-6, 6, -6], y: [0, -5, 0] }}
              transition={lightweightMode ? undefined : { duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              <BotanicalRose className="h-12 w-12 sm:h-14 sm:w-14" />
            </motion.div>
            <GoldenHeartCrest className="h-24 w-24 sm:h-28 sm:w-28" />
            <motion.div
              animate={lightweightMode ? undefined : { rotate: [6, -6, 6], y: [0, -5, 0] }}
              transition={lightweightMode ? undefined : { duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
            >
              <BotanicalRose className="h-12 w-12 sm:h-14 sm:w-14" />
            </motion.div>
          </div>

          <p className="mt-4 text-xs font-semibold tracking-[0.2em] uppercase text-[var(--t-secondary)]">
            {store.welcome.recipientName?.trim()
              ? `For ${store.welcome.recipientName.trim()}`
              : 'Grand Finale'}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[var(--t-accent)] sm:text-4xl">
            {store.finalSurprise.headline || 'The Final Surprise'}
          </h1>

          {!finaleOpened && store.finalSurprise.message.trim() ? (
            <button
              type="button"
              onClick={() => {
                setFinaleOpened(true);
                onGiftRevealSound();
                triggerEffect('fireworks', 35, 35);
                triggerEffect('hearts', 50, 50);
                triggerEffect('petals', 65, 25);
              }}
              className="mt-7 inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--t-gold)] bg-[var(--t-accent)] px-8 py-3 text-sm font-semibold text-[var(--t-accent-contrast)] shadow-lg transition hover:opacity-95"
            >
              <Gift className="h-4 w-4 text-[var(--t-gold)]" />
              <span>Open Final Surprise</span>
            </button>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="mx-auto mt-6 max-w-xl rounded-2xl border border-[var(--t-gold)] bg-[var(--t-surface)] p-6 shadow-inner"
            >
              {store.finalSurprise.message.trim() && (
                <p className="whitespace-pre-wrap font-serif text-xl italic leading-relaxed text-[var(--t-accent)] sm:text-2xl">
                  {store.finalSurprise.message}
                </p>
              )}
              {store.finalSurprise.closingMessage?.trim() && (
                <p className="mt-4 border-t border-[var(--t-border)] pt-3 text-sm text-[var(--t-text-muted)]">
                  {store.finalSurprise.closingMessage}
                </p>
              )}
              {!store.finalSurprise.message.trim() && !store.finalSurprise.closingMessage?.trim() && (
                <p className="text-sm font-medium text-[var(--t-text)]">
                  Thank you for opening &ldquo;{store.welcome.title}&rdquo;.
                </p>
              )}
            </motion.div>
          )}

          {/* Final Screen Actions */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {readOnly && (
              <button
                type="button"
                onClick={onOpenResponseModal}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[var(--t-gold)] bg-[var(--t-accent)] px-6 py-3 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-md hover:opacity-95"
              >
                <Heart className="h-4 w-4 text-[var(--t-gold)]" />
                <span>{hasSentResponse ? 'View or Edit Response ❤️' : 'Send Your Response ❤️'}</span>
              </button>
            )}

            {store.finalSurprise.allowReplay !== false && (
              <button
                type="button"
                onClick={() => {
                  setStepIndex(0);
                  setFinaleOpened(false);
                  onReplay();
                }}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-5 py-3 text-xs font-semibold text-[var(--t-accent)] hover:border-[var(--t-gold)]"
              >
                <RotateCcw className="h-4 w-4 text-[var(--t-secondary)]" />
                <span>Replay Surprise</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    switch (currentStep.kind) {
      case 'message': {
        const msg = store.messages.find((m) => m.id === currentStep.targetId);
        if (!msg) return null;
        return (
          <SealedItemRevealCard
            key={`step-${currentStep.id}`}
            title="A Heartfelt Message"
            subtitle="Tap to open and read this sealed note"
            badge="Heartfelt Message"
            openConfig={msg.openConfig}
            funnyMode={store.funnyMode}
            stickers={msg.stickers}
            sfxVolume={sfxVol}
            sfxMuted={sfxMuted}
            defaultOpen={false}
            allowToggleClose={true}
            lightweightMode={lightweightMode}
            onTriggerEffect={triggerEffect}
          >
            {() => (
              <div className="p-2 text-center sm:p-6">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-1 text-[11px] font-semibold tracking-wider uppercase text-[var(--t-secondary)]">
                  Heartfelt Message
                </span>
                <h1 className="mt-4 font-serif text-3xl font-semibold text-[var(--t-accent)] sm:text-4xl">
                  {msg.title}
                </h1>
                <p className="mx-auto mt-5 max-w-2xl whitespace-pre-wrap text-base leading-relaxed text-[var(--t-text)] sm:text-lg">
                  {msg.body}
                </p>
                <p className="mt-6 text-xs text-[var(--t-text-muted)]">{msg.createdAt}</p>
              </div>
            )}
          </SealedItemRevealCard>
        );
      }

      case 'photo': {
        const photoIdx = store.photos.findIndex((p) => p.id === currentStep.targetId);
        const photo = photoIdx >= 0 ? store.photos[photoIdx] : null;
        if (!photo) return null;
        return (
          <SealedItemRevealCard
            key={`step-${currentStep.id}`}
            title={photo.caption || 'A Cherished Memory'}
            subtitle="Tap to unwrap this photograph"
            badge="Memory Photograph"
            funnyMode={store.funnyMode}
            stickers={photo.stickers}
            sfxVolume={sfxVol}
            sfxMuted={sfxMuted}
            defaultOpen={false}
            allowToggleClose={true}
            lightweightMode={lightweightMode}
            onTriggerEffect={triggerEffect}
          >
            {() => (
              <div>
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider uppercase text-[var(--t-secondary)]">
                      Memory Photograph
                    </p>
                    <h1 className="font-serif text-2xl font-semibold text-[var(--t-accent)] sm:text-3xl">
                      {photo.caption || 'Cherished Moment'}
                    </h1>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenLightbox(store.photos, photoIdx)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-2 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                  >
                    <Maximize2 className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                    <span>Full Screen &amp; Zoom</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenLightbox(store.photos, photoIdx)}
                  aria-label={`Open full screen viewer for ${photo.caption || 'photo'}`}
                  className="group relative block w-full overflow-hidden rounded-2xl border border-[var(--t-border)] bg-black/5"
                >
                  <img
                    src={photo.imageUrl}
                    alt={photo.caption || 'Memory photo'}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="mx-auto max-h-[58vh] w-full object-contain transition-transform duration-300 group-hover:scale-[1.01]"
                  />
                </button>
                {photo.dateLabel && (
                  <p className="mt-3 text-center text-xs text-[var(--t-text-muted)]">{photo.dateLabel}</p>
                )}
              </div>
            )}
          </SealedItemRevealCard>
        );
      }

      case 'video': {
        const vid = store.videos.find((v) => v.id === currentStep.targetId);
        if (!vid) return null;
        const playableUrl =
          hydratedUrls[`vid:${vid.id}`] ||
          (vid.serverUrl && isServerMediaPath(vid.serverUrl) ? vid.serverUrl : '') ||
          vid.url;

        return (
          <SealedItemRevealCard
            key={`step-${currentStep.id}`}
            title={vid.title}
            subtitle={`Video Memory · ${vid.category}`}
            badge="Video Gift"
            openConfig={vid.openConfig}
            funnyMode={store.funnyMode}
            sfxVolume={sfxVol}
            sfxMuted={sfxMuted}
            defaultOpen={false}
            allowToggleClose={true}
            lightweightMode={lightweightMode}
            onTriggerEffect={triggerEffect}
          >
            {() => (
              <div>
                <p className="text-[11px] font-semibold tracking-wider uppercase text-[var(--t-secondary)]">
                  Video Memory · {vid.category}
                </p>
                <h1 className="mt-1 font-serif text-2xl font-semibold text-[var(--t-accent)] sm:text-3xl">
                  {vid.title}
                </h1>
                {vid.description && (
                  <p className="mt-1 text-sm text-[var(--t-text-muted)]">{vid.description}</p>
                )}

                {vid.sourceType === 'embed' ? (
                  <div className="mt-4">
                    <UniversalMediaPlayer
                      url={playableUrl || vid.embedUrl || ''}
                      title={vid.title}
                      sourceType={vid.sourceType}
                      embedUrl={vid.embedUrl}
                      onPlaybackStart={onMediaPlaybackStart}
                    />
                  </div>
                ) : (
                  <div className="mt-4 aspect-video w-full overflow-hidden rounded-2xl border border-[var(--t-gold)] bg-black shadow-lg">
                    {vid.sourceType === 'youtube' && vid.embedUrl ? (
                      <StepSyncedYouTubeFrame
                        key={vid.id}
                        sourceId={`step-vid-yt-${vid.id}`}
                        src={vid.embedUrl}
                        title={vid.title}
                        onLoadNotify={onMediaPlaybackStart}
                        className="h-full w-full border-0"
                      />
                    ) : playableUrl ? (
                      <StepSyncedVideo
                        key={`${vid.id}-${playableUrl}`}
                        sourceId={`step-vid-${vid.id}`}
                        src={playableUrl}
                        onPlayNotify={() => {
                          onMediaPlaybackStart?.();
                          setStepVideoError('');
                        }}
                        onError={() =>
                          setStepVideoError('Unable to play this video source. Please check the link or re-upload.')
                        }
                        className="h-full w-full bg-black object-contain"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-6 text-center text-xs text-[#FFF9F2]/80">
                        Loading video source...
                      </div>
                    )}
                  </div>
                )}
                {stepVideoError && (
                  <p role="alert" className="mt-2 text-xs font-medium text-[var(--t-accent)]">
                    {stepVideoError}
                  </p>
                )}
              </div>
            )}
          </SealedItemRevealCard>
        );
      }

      case 'track': {
        const track = store.tracks.find((t) => t.id === currentStep.targetId);
        if (!track) return null;
        const playableAudio =
          hydratedUrls[`trk:${track.id}`] ||
          (track.serverUrl && isServerMediaPath(track.serverUrl) ? track.serverUrl : '') ||
          track.audioUrl;

        return (
          <SealedItemRevealCard
            key={`step-${currentStep.id}`}
            title={track.title}
            subtitle={track.artist || 'Curated Song'}
            badge="Music Gift"
            funnyMode={store.funnyMode}
            sfxVolume={sfxVol}
            sfxMuted={sfxMuted}
            defaultOpen={false}
            allowToggleClose={true}
            lightweightMode={lightweightMode}
            onTriggerEffect={triggerEffect}
          >
            {() => (
              <div>
                <p className="text-center text-[11px] font-semibold tracking-wider uppercase text-[var(--t-secondary)]">
                  Curated Song
                </p>
                <h1 className="mt-1 text-center font-serif text-3xl font-semibold text-[var(--t-accent)]">
                  {track.title}
                </h1>
                <p className="mt-1 text-center text-sm text-[var(--t-text-muted)]">{track.artist}</p>

                {track.sourceType === 'youtube' && track.embedUrl ? (
                  <div className="mt-5 aspect-video w-full overflow-hidden rounded-2xl border border-[var(--t-gold)] bg-black shadow-lg">
                    <StepSyncedYouTubeFrame
                      key={track.id}
                      sourceId={`step-trk-yt-${track.id}`}
                      src={track.embedUrl}
                      title={track.title}
                      onLoadNotify={onMediaPlaybackStart}
                      className="h-full w-full border-0"
                    />
                  </div>
                ) : (
                  <div className="mt-6 flex flex-col items-center gap-5">
                    <div className="flex h-36 w-36 items-center justify-center rounded-2xl border border-[var(--t-gold)] bg-gradient-to-br from-[#653B4A] via-[#7A4B5C] to-[#46353B] shadow-md">
                      <div
                        className={`flex h-24 w-24 items-center justify-center rounded-full border border-[var(--t-gold)] bg-[#2A1D22] ${
                          stepAudioPlaying && !lightweightMode ? 'animate-slow-spin' : ''
                        }`}
                      >
                        <Disc3 className="h-16 w-16 text-[var(--t-gold)]" />
                      </div>
                    </div>

                    {playableAudio && (
                      <audio
                        ref={stepAudioRef}
                        src={playableAudio}
                        controls
                        onPlay={() => {
                          mediaCoordinator.notifyPlay('step-audio');
                          onMediaPlaybackStart?.();
                          setStepAudioPlaying(true);
                          setStepAudioError('');
                        }}
                        onPause={() => setStepAudioPlaying(false)}
                        onEnded={() => setStepAudioPlaying(false)}
                        onError={() =>
                          setStepAudioError('Unable to load or play this song file.')
                        }
                        className="w-full max-w-md"
                      />
                    )}
                    {stepAudioError && (
                      <p role="alert" className="text-xs font-medium text-[var(--t-accent)]">
                        {stepAudioError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </SealedItemRevealCard>
        );
      }

      case 'funny':
      case 'joke': {
        const list = currentStep.kind === 'funny' ? store.funnyQuestions : store.jokes;
        const item = list.find((x) => x.id === currentStep.targetId);
        if (!item) return null;
        const isRevealed = Boolean(revealedSpoilers[item.id]);
        return (
          <article className="vellum-card rounded-3xl p-7 text-center shadow-xl sm:p-12">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-3.5 py-1 text-[11px] font-semibold tracking-wider uppercase text-[var(--t-secondary)]">
              {currentStep.kind === 'funny' ? 'Funny Corner' : 'Little Joke'}
            </span>
            <h1 className="mt-4 font-serif text-3xl font-semibold text-[var(--t-accent)] sm:text-4xl">
              {item.title}
            </h1>
            {item.body && (
              isRevealed ? (
                <motion.p
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="mx-auto mt-6 max-w-xl whitespace-pre-wrap rounded-2xl border border-[var(--t-gold)] bg-[var(--t-surface)] p-5 text-base font-medium leading-relaxed text-[var(--t-accent)]"
                >
                  {item.body}
                </motion.p>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setRevealedSpoilers((prev) => ({ ...prev, [item.id]: true }));
                    triggerEffect('sparkles', 50, 45);
                  }}
                  className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--t-accent)] px-6 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-md hover:opacity-90"
                >
                  <Sparkles className="h-4 w-4 text-[var(--t-gold)]" />
                  <span>{currentStep.kind === 'joke' ? 'Reveal Punchline' : 'Reveal Answer'}</span>
                </button>
              )
            )}
          </article>
        );
      }

      case 'gift': {
        const box = store.gifts.find((g) => g.id === currentStep.targetId);
        if (!box) return null;
        const isOpen = Boolean(openedGifts[box.id]);
        return (
          <article className="vellum-card rounded-3xl p-7 text-center shadow-xl sm:p-12">
            <p className="text-[11px] font-semibold tracking-wider uppercase text-[var(--t-secondary)]">
              Interactive Gift Box
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[var(--t-accent)]">{box.label}</h1>

            <div className="mt-6 flex min-h-[200px] flex-col items-center justify-center">
              {!isOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpenedGifts((prev) => ({ ...prev, [box.id]: true }));
                    onGiftRevealSound();
                    triggerEffect('hearts', 50, 45);
                    triggerEffect('sparkles', 50, 40);
                  }}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--t-gold)] bg-[var(--t-accent)] px-7 py-3 text-sm font-semibold text-[var(--t-accent-contrast)] shadow-lg hover:opacity-95"
                >
                  <Gift className="h-4 w-4 text-[var(--t-gold)]" />
                  <span>Click to Unwrap {box.label}</span>
                </button>
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="relative w-full max-w-lg rounded-2xl border border-[var(--t-gold)] bg-[var(--t-surface)] p-6 shadow-inner"
                >
                  <div className="mb-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setOpenedGifts((prev) => ({ ...prev, [box.id]: false }))}
                      aria-label={`Close ${box.label}`}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-1 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Close Box</span>
                    </button>
                  </div>
                  {box.imageUrl && (
                    <img
                      src={box.imageUrl}
                      alt={box.label}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="mx-auto mb-4 max-h-56 rounded-xl object-contain"
                    />
                  )}
                  <p className="whitespace-pre-wrap font-serif text-xl italic leading-relaxed text-[var(--t-accent)]">
                    {box.message}
                  </p>
                </motion.div>
              )}
            </div>
          </article>
        );
      }

      case 'letter': {
        const letter = store.secretLetters.find((l) => l.id === currentStep.targetId);
        if (!letter) return null;
        const isOpen = Boolean(openedLetters[letter.id]);
        const styleCfg = letter.letterStyle;
        const paperBg =
          styleCfg?.paperColor ||
          (styleCfg?.paperStyle === 'midnight-star'
            ? '#1B1F3B'
            : styleCfg?.paperStyle === 'lavender-mist'
              ? '#F6F2FF'
              : styleCfg?.paperStyle === 'silk-blush'
                ? '#FFF3F7'
                : '#FFF9F2');
        const textColor =
          styleCfg?.textColor || (styleCfg?.paperStyle === 'midnight-star' ? '#FFF8EE' : '#46353B');

        return (
          <article className="vellum-card relative overflow-hidden rounded-3xl p-6 shadow-xl sm:p-10">
            <InteractiveStickerLayer stickers={letter.stickers ?? []} />
            <div className="relative z-20">
              <p className="text-center text-[11px] font-semibold tracking-wider uppercase text-[var(--t-secondary)]">
                Secret Letter
              </p>
              <h1 className="mt-1 text-center font-serif text-3xl font-semibold text-[var(--t-accent)]">
                {letter.title}
              </h1>

              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    const next = !isOpen;
                    setOpenedLetters((prev) => ({ ...prev, [letter.id]: next }));
                    if (next) {
                      const snd = letter.openConfig?.soundEffect || 'page-unfold';
                      if (snd !== 'none') soundSynth.playEffectSound(snd, sfxVol, sfxMuted);
                      triggerEffect('petals', 50, 20);
                      triggerEffect('hearts', 50, 50);
                    }
                  }}
                  className="flex flex-col items-center rounded-2xl border border-[#C58B86] bg-gradient-to-br from-[#E9C4C0] via-[#DFB4B0] to-[#C58B86]/80 px-10 py-6 shadow-inner transition hover:brightness-[1.03]"
                >
                  <WaxHeartSeal className="h-14 w-14 drop-shadow" initials={letter.sealInitials} />
                  <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#653B4A]">
                    <Mail className="h-3.5 w-3.5" />
                    <span>
                      {isOpen
                        ? 'Close Envelope'
                        : letter.openConfig?.button?.label?.trim() || 'Break Seal & Read Letter'}
                    </span>
                  </span>
                </button>
              </div>

              <AnimatePresence>
                {isOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    style={{ backgroundColor: paperBg, color: textColor }}
                    className={`mx-auto mt-5 max-w-xl rounded-2xl border border-[#D8B878]/55 p-6 shadow-sm ${
                      styleCfg?.textAlign === 'center' ? 'text-center' : 'text-left'
                    }`}
                  >
                    <div className="mb-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setOpenedLetters((prev) => ({ ...prev, [letter.id]: false }))}
                        aria-label={`Close letter ${letter.title}`}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-current/25 px-2.5 py-1 text-xs font-medium opacity-80 hover:opacity-100"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Close Letter</span>
                      </button>
                    </div>
                    {letter.recipient && (
                      <p className="font-serif text-xl italic">Dear {letter.recipient},</p>
                    )}
                    <p
                      className={`mt-3 whitespace-pre-wrap leading-relaxed ${
                        styleCfg?.fontFamily === 'sans'
                          ? 'font-sans'
                          : styleCfg?.fontFamily === 'mono'
                            ? 'font-mono'
                            : 'font-serif italic'
                      } ${
                        styleCfg?.fontSize === 'sm'
                          ? 'text-base'
                          : styleCfg?.fontSize === 'lg'
                            ? 'text-2xl'
                            : 'text-xl'
                      }`}
                    >
                      {letter.body}
                    </p>
                    {letter.sender && (
                      <p className="mt-5 text-right font-serif text-xl italic font-semibold">
                        — {letter.sender}
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </article>
        );
      }

      case 'note': {
        const note = store.personalNotes.find((n) => n.id === currentStep.targetId);
        if (!note) return null;
        const isPoem = note.entryType === 'poetry';
        return (
          <SealedItemRevealCard
            key={`step-${currentStep.id}`}
            title={note.title}
            subtitle={isPoem ? 'Tap to reveal heartfelt poem' : 'Tap to reveal personal note'}
            badge={isPoem ? 'Poetry' : 'Personal Note'}
            openConfig={note.openConfig}
            funnyMode={store.funnyMode}
            stickers={note.stickers}
            sfxVolume={sfxVol}
            sfxMuted={sfxMuted}
            defaultOpen={false}
            allowToggleClose={true}
            lightweightMode={lightweightMode}
            onTriggerEffect={triggerEffect}
          >
            {() => (
              <div className="mx-auto max-w-2xl rounded-2xl border border-[#D8B878]/70 bg-[#FFF9F2] p-6 shadow-inner sm:p-10">
                <p className="text-center text-[11px] font-semibold tracking-[0.2em] uppercase text-[#C58B86]">
                  {isPoem ? 'Poetry' : 'Personal Note'}
                </p>
                <h1 className="mt-2 text-center font-serif text-3xl font-semibold text-[#653B4A]">
                  {note.title}
                </h1>
                <p
                  className={`mt-5 whitespace-pre-wrap leading-relaxed text-[#46353B] ${
                    isPoem ? 'text-center font-serif text-xl italic' : 'text-base'
                  }`}
                >
                  {note.body}
                </p>
                <p className="mt-6 text-center text-xs text-[#46353B]/60">{note.updatedAt}</p>
              </div>
            )}
          </SealedItemRevealCard>
        );
      }

      case 'stickers': {
        const stickers = store.stickers ?? [];
        return (
          <article className="vellum-card rounded-3xl p-8 text-center shadow-xl sm:p-12">
            <p className="text-[11px] font-semibold tracking-wider uppercase text-[var(--t-secondary)]">
              Sticker Keepsakes
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[var(--t-accent)]">
              Handpicked For You
            </h1>
            <div className="mt-6 flex flex-wrap justify-center gap-4">
              {stickers.map((sym, i) => (
                <motion.span
                  key={`${sym}-${i}`}
                  animate={lightweightMode ? undefined : { y: [0, -6, 0] }}
                  transition={lightweightMode ? undefined : { duration: 2.2, delay: i * 0.15, repeat: Infinity }}
                  className="inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--t-gold)] bg-[var(--t-surface)] text-3xl shadow-md"
                >
                  {sym}
                </motion.span>
              ))}
            </div>
          </article>
        );
      }
      case 'custom-section': {
        const sec = (store.customSections ?? []).find((s) => s.id === currentStep.targetId);
        if (!sec) return null;
        const secPhotos: PhotoEntry[] = sec.items
          .filter((it) => it.itemType === 'photo' && it.url)
          .map((it) => ({
            id: it.id,
            imageUrl: it.url!,
            caption: it.title || it.body || sec.name,
            dateLabel: it.createdAt,
          }));

        return (
          <article className="vellum-card rounded-3xl p-6 shadow-xl sm:p-10 space-y-6">
            <div className="text-center">
              <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[var(--t-secondary)]">
                {store.welcome.purpose?.trim() || 'Gift Section'}
              </p>
              <h1 className="mt-1 font-serif text-3xl font-semibold text-[var(--t-accent)] sm:text-4xl">
                {sec.name}
              </h1>
              {sec.description && (
                <p className="mx-auto mt-2 max-w-2xl text-sm text-[var(--t-text-muted)]">
                  {sec.description}
                </p>
              )}
            </div>

            <div className="space-y-5">
              {sec.items.map((item, idx) => {
                const playableUrl =
                  hydratedUrls[`csi:${item.id}`] ||
                  (item.serverUrl && isServerMediaPath(item.serverUrl) ? item.serverUrl : '') ||
                  item.url ||
                  '';
                const hydratedMime = hydratedMimes[`csi:${item.id}`] || '';
                const isFunnyAudio =
                  item.itemType === 'funny' &&
                  (hydratedMime.startsWith('audio/') ||
                    /\.(mp3|wav|ogg|m4a|aac|weba)(\?|$)/i.test(playableUrl));

                return (
                  <SealedItemRevealCard
                    key={`${currentStep.id}-${item.id}`}
                    title={
                      item.itemType === 'message' || item.itemType === 'note'
                        ? `Gift #${idx + 1} · ${item.title}`
                        : item.title
                    }
                    subtitle={`Item ${idx + 1} of ${sec.items.length} · Tap to unwrap`}
                    badge={
                      item.itemType === 'embed'
                        ? 'In-App Link'
                        : item.itemType === 'funny'
                          ? 'Funny Surprise'
                          : item.itemType === 'track'
                            ? 'Song Gift'
                            : item.itemType === 'video'
                              ? 'Video Gift'
                              : 'Sealed Gift'
                    }
                    openConfig={item.openConfig}
                    funnyMode={store.funnyMode}
                    stickers={item.stickers}
                    sfxVolume={sfxVol}
                    sfxMuted={sfxMuted}
                    defaultOpen={false}
                    lightweightMode={lightweightMode}
                    onTriggerEffect={triggerEffect}
                  >
                    {() => {
                      if (item.itemType === 'message') {
                        return (
                          <div className="text-center">
                            <h2 className="font-serif text-2xl font-semibold text-[var(--t-accent)]">
                              {item.title}
                            </h2>
                            {item.body && (
                              <p className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-[var(--t-text)]">
                                {item.body}
                              </p>
                            )}
                          </div>
                        );
                      }

                      if (item.itemType === 'note') {
                        return (
                          <div className="rounded-2xl border border-[#D8B878]/65 bg-[#FFF9F2] p-6 text-center shadow-sm">
                            <h2 className="font-serif text-2xl font-semibold text-[#653B4A]">
                              {item.title}
                            </h2>
                            {item.body && (
                              <p className="mt-3 whitespace-pre-wrap font-serif text-xl italic leading-relaxed text-[#46353B]">
                                {item.body}
                              </p>
                            )}
                          </div>
                        );
                      }

                      if (item.itemType === 'photo' && item.url) {
                        const photoIdx = secPhotos.findIndex((p) => p.id === item.id);
                        return (
                          <div>
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <p className="font-serif text-lg font-semibold text-[var(--t-accent)]">
                                {item.title}
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  if (photoIdx >= 0) onOpenLightbox(secPhotos, photoIdx);
                                }}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--t-border)] px-3 py-1 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
                              >
                                <Maximize2 className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
                                <span>Full Screen</span>
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (photoIdx >= 0) onOpenLightbox(secPhotos, photoIdx);
                              }}
                              className="block w-full overflow-hidden rounded-xl bg-black/5"
                            >
                              <img
                                src={item.url}
                                alt={item.title}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="mx-auto max-h-[52vh] w-full object-contain"
                              />
                            </button>
                          </div>
                        );
                      }

                      if (item.itemType === 'embed') {
                        return (
                          <div className="space-y-3">
                            <p className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                              {item.title}
                            </p>
                            {item.body && (
                              <p className="text-xs text-[var(--t-text-muted)]">{item.body}</p>
                            )}
                            <UniversalMediaPlayer
                              url={playableUrl || item.embedUrl || ''}
                              title={item.title}
                              sourceType={item.sourceType}
                              embedUrl={item.embedUrl}
                              onPlaybackStart={onMediaPlaybackStart}
                            />
                          </div>
                        );
                      }

                      if (item.itemType === 'funny') {
                        return (
                          <div className="space-y-3">
                            <p className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                              {item.title}
                            </p>
                            {item.body && (
                              <p className="whitespace-pre-wrap rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface-soft)] p-4 text-base text-[var(--t-text)]">
                                {item.body}
                              </p>
                            )}
                            {(playableUrl || item.embedUrl) &&
                              (isFunnyAudio ? (
                                <StepSyncedAudio
                                  sourceId={`step-cs-funny-aud-${item.id}`}
                                  src={playableUrl}
                                  onPlayNotify={onMediaPlaybackStart}
                                  className="w-full"
                                />
                              ) : (
                                <UniversalMediaPlayer
                                  url={playableUrl || item.embedUrl || ''}
                                  title={item.title}
                                  sourceType={item.sourceType}
                                  embedUrl={item.embedUrl}
                                  onPlaybackStart={onMediaPlaybackStart}
                                />
                              ))}
                          </div>
                        );
                      }

                      if (item.itemType === 'video') {
                        return (
                          <div>
                            <p className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                              {item.title}
                            </p>
                            {item.body && (
                              <p className="mt-1 text-xs text-[var(--t-text-muted)]">{item.body}</p>
                            )}
                            {item.sourceType === 'embed' ? (
                              <div className="mt-3">
                                <UniversalMediaPlayer
                                  url={playableUrl || item.embedUrl || ''}
                                  title={item.title}
                                  sourceType={item.sourceType}
                                  embedUrl={item.embedUrl}
                                  onPlaybackStart={onMediaPlaybackStart}
                                />
                              </div>
                            ) : (
                              <div className="mt-3 aspect-video w-full overflow-hidden rounded-xl border border-[var(--t-gold)] bg-black">
                                {item.sourceType === 'youtube' && item.embedUrl ? (
                                  <StepSyncedYouTubeFrame
                                    sourceId={`step-cs-vid-yt-${item.id}`}
                                    src={item.embedUrl}
                                    title={item.title}
                                    onLoadNotify={onMediaPlaybackStart}
                                    className="h-full w-full border-0"
                                  />
                                ) : playableUrl ? (
                                  <StepSyncedVideo
                                    sourceId={`step-cs-vid-${item.id}`}
                                    src={playableUrl}
                                    onPlayNotify={onMediaPlaybackStart}
                                    onError={() =>
                                      setStepVideoError('Unable to play this video clip.')
                                    }
                                    className="h-full w-full bg-black object-contain"
                                  />
                                ) : (
                                  <div className="flex h-full items-center justify-center text-xs text-white/75">
                                    Loading video...
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      }

                      if (item.itemType === 'track') {
                        return (
                          <div>
                            <p className="font-serif text-xl font-semibold text-[var(--t-accent)]">
                              {item.title}
                            </p>
                            {item.artist && (
                              <p className="text-xs text-[var(--t-text-muted)]">{item.artist}</p>
                            )}
                            {item.sourceType === 'youtube' && item.embedUrl ? (
                              <div className="mt-3 aspect-video w-full overflow-hidden rounded-xl border border-[var(--t-gold)] bg-black">
                                <StepSyncedYouTubeFrame
                                  sourceId={`step-cs-trk-yt-${item.id}`}
                                  src={item.embedUrl}
                                  title={item.title}
                                  onLoadNotify={onMediaPlaybackStart}
                                  className="h-full w-full border-0"
                                />
                              </div>
                            ) : playableUrl ? (
                              <StepSyncedAudio
                                sourceId={`step-cs-trk-aud-${item.id}`}
                                src={playableUrl}
                                onPlayNotify={onMediaPlaybackStart}
                                className="mt-3 w-full"
                              />
                            ) : (
                              <p className="mt-2 text-xs text-[var(--t-text-muted)]">Loading song...</p>
                            )}
                          </div>
                        );
                      }

                      return null;
                    }}
                  </SealedItemRevealCard>
                );
              })}
            </div>
          </article>
        );
      }

      case 'chat': {
        return (
          <ChatRoomView
            chat={store.chatExperience ?? DEFAULT_CHAT_EXPERIENCE}
            isRecipientView={readOnly}
            sfxVolume={sfxVol}
            sfxMuted={sfxMuted}
            onTriggerEffect={triggerEffect}
            onBack={stepIndex > 0 ? handleBack : undefined}
            onClose={onClose}
            onOpenPhotoLightbox={onOpenLightbox}
          />
        );
      }
    }
  };

  return (
    <div
      data-testid="step-by-step-surprise-view"
      className="flex min-h-screen flex-col justify-between bg-[var(--t-bg)]"
    >
      {/* Sticky Top Header */}
      <header
        style={{ backgroundColor: 'var(--t-header-bg)' }}
        className="sticky top-0 z-40 border-b border-[var(--t-border)] backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={stepIndex > 0 ? handleBack : onClose}
              aria-label={stepIndex > 0 ? 'Previous surprise step' : 'Back to chapters'}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
              <span className="hidden sm:inline">{stepIndex > 0 ? 'Back' : 'Chapters'}</span>
            </button>
            <div className="min-w-0">
              <p className="truncate font-serif text-base font-semibold text-[var(--t-accent)] sm:text-lg">
                {store.welcome.title}
              </p>
              <p className="text-[11px] font-medium text-[var(--t-text-muted)]" data-testid="step-progress-label">
                {isFinalScreen
                  ? `Final Step · ${totalStepsCount} of ${totalStepsCount}`
                  : `Step ${stepIndex + 1} of ${activeSteps.length}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Fallback manual Play Music banner button if browser blocked autoplay */}
            {autoplayBlocked && !sound.backgroundPlaying && onManualPlayMusic && (
              <button
                type="button"
                onClick={onManualPlayMusic}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-xs animate-pulse"
              >
                <Music className="h-3.5 w-3.5 text-[var(--t-gold)]" />
                <span>Play Music</span>
              </button>
            )}

            {/* Background Music Controls */}
            {(sound.autoPlayEnabled || sound.backgroundPlaying || Boolean(sound.customAmbientUrl) || Boolean(sound.backgroundTrackId)) && (
              <div className="flex items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-1">
                <button
                  type="button"
                  onClick={() => onUpdateSound({ backgroundPlaying: !sound.backgroundPlaying })}
                  aria-label={sound.backgroundPlaying ? 'Pause background music' : 'Play background music'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                >
                  {sound.backgroundPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSound({ muted: !sound.muted })}
                  aria-label={sound.muted ? 'Unmute background music' : 'Mute background music'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
                >
                  {sound.muted ? <VolumeX className="h-3.5 w-3.5 text-[var(--t-secondary)]" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
              </div>
            )}

            {/* Top Backup Button */}
            <button
              type="button"
              onClick={onOpenBackup}
              aria-label="Open backup options"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
            >
              <HardDriveDownload className="h-3.5 w-3.5 text-[var(--t-secondary)]" />
              <span>Backup</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close surprise view"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-medium text-[var(--t-accent)] hover:border-[var(--t-gold)]"
            >
              <X className="h-3.5 w-3.5" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Thin Gold Progress Bar */}
        <div className="h-1 w-full bg-[var(--t-border)]">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full bg-[var(--t-gold)] transition-all duration-300"
          />
        </div>
      </header>

      {/* Main Centered Single-Step Stage */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep ? currentStep.id : 'final-screen'}
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          >
            {renderStepStage()}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Step Navigation + Visible Close Surprise Button */}
      <footer className="border-t border-[var(--t-border)] bg-[var(--t-surface)]/90 px-4 py-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-3">
          <div className="flex w-full items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleBack}
              disabled={stepIndex === 0}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--t-accent)] transition hover:border-[var(--t-gold)] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Back</span>
            </button>

            <span className="text-xs font-medium text-[var(--t-text-muted)]">
              {isFinalScreen ? 'Final Screen' : `${stepIndex + 1} / ${activeSteps.length}`}
            </span>

            {!isFinalScreen ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--t-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-sm transition hover:opacity-90"
              >
                <span>{stepIndex === activeSteps.length - 1 ? 'Final Surprise' : 'Next'}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--t-gold)] bg-[var(--t-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-sm transition hover:opacity-90"
              >
                <span>Done</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="step-view-bottom-close"
            className="inline-flex min-h-[44px] w-full max-w-xs items-center justify-center gap-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-5 py-2.5 text-xs font-semibold text-[var(--t-accent)] transition hover:border-[var(--t-gold)] hover:bg-[var(--t-surface-soft)]"
          >
            <X className="h-4 w-4 text-[var(--t-secondary)]" />
            <span>Close Surprise</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
