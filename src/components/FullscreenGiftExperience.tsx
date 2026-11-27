import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Gift,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  GiftBox3DConfig,
  GiftStoreState,
  MagicalEffectType,
  SceneTimelineEntry,
} from '../types/gift';
import {
  DEFAULT_CINEMATIC_SETTINGS,
  DEFAULT_GIFT_3D_CONFIG,
  MOOD_CATEGORY_OPTIONS,
  SCENE_OBJECT_CATALOG,
} from '../utils/backgroundPresets';
import { soundSynth } from '../utils/soundSynth';
import { MagicalGift3DCanvas } from './three/MagicalGift3DCanvas';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  store: GiftStoreState;
  soundVolume?: number;
  soundMuted?: boolean;
  onToggleMute?: () => void;
  triggerEffect: (type: MagicalEffectType, x?: number, y?: number) => void;
  isReadOnly?: boolean;
  onEnterKeepsakeChapters?: () => void;
}

export const FullscreenGiftExperience: React.FC<Props> = ({
  isOpen,
  onClose,
  store,
  soundVolume = 0.75,
  soundMuted = false,
  onToggleMute,
  triggerEffect,
  onEnterKeepsakeChapters,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [opened, setOpened] = useState(false);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [progressPct, setProgressPct] = useState(0);

  const cinematicSettings = store.cinematicSettings ?? DEFAULT_CINEMATIC_SETTINGS;
  const baseBox = store.giftBox3D ?? DEFAULT_GIFT_3D_CONFIG;

  const scenes: SceneTimelineEntry[] = useMemo(() => {
    if (store.cinematicTimeline && store.cinematicTimeline.length > 0) {
      return store.cinematicTimeline;
    }
    return [
      {
        id: 'default_cinema_scene',
        title: store.welcome.title || 'Your Magical Gift',
        mood: baseBox.mood ?? cinematicSettings.lightingMood ?? 'romantic',
        durationSec: 8,
        transition: 'fade',
        headline: store.welcome.title || 'A Special Surprise For You',
        message:
          store.welcome.subtitle ||
          store.finalSurprise.message ||
          'Tap the 3D gift box to unwrap your surprise and reveal what is waiting inside.',
        boxShape: baseBox.boxShape,
        boxColor: baseBox.boxColor,
        lidColor: baseBox.lidColor,
        ribbonColor: baseBox.ribbonColor,
        bowColor: baseBox.bowColor,
        openingStyle: baseBox.openingStyle,
        soundEffect: baseBox.openSound,
        effectIntensity: baseBox.effectIntensity ?? 0.85,
        objects: baseBox.sceneObjects ?? [],
      },
    ];
  }, [
    store.cinematicTimeline,
    store.welcome.title,
    store.welcome.subtitle,
    store.finalSurprise.message,
    baseBox,
    cinematicSettings.lightingMood,
  ]);

  const safeSceneIdx = Math.min(sceneIdx, Math.max(0, scenes.length - 1));
  const currentScene = scenes[safeSceneIdx];

  const moodMeta =
    MOOD_CATEGORY_OPTIONS.find((m) => m.id === currentScene.mood) ?? MOOD_CATEGORY_OPTIONS[0];

  const sceneBoxConfig: GiftBox3DConfig = useMemo(
    () => ({
      ...baseBox,
      boxShape: currentScene.boxShape,
      boxColor: currentScene.boxColor,
      lidColor: currentScene.lidColor,
      ribbonColor: currentScene.ribbonColor,
      bowColor: currentScene.bowColor,
      openingStyle: currentScene.openingStyle,
      openSound: currentScene.soundEffect,
      mood: currentScene.mood,
      effectIntensity: currentScene.effectIntensity,
      sceneObjects: currentScene.objects,
      lightweightMode: Boolean(store.lightweightMode || baseBox.lightweightMode),
    }),
    [baseBox, currentScene, store.lightweightMode],
  );

  useEffect(() => {
    if (!isOpen) {
      setSceneIdx(0);
      setOpened(false);
      setIsAutoPlaying(false);
      setProgressPct(0);
      if (typeof document !== 'undefined' && document.fullscreenElement === stageRef.current) {
        void document.exitFullscreen?.().catch(() => {});
      }
    }
  }, [isOpen]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleFsChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
      } else if (e.key === 'ArrowRight' && safeSceneIdx < scenes.length - 1) {
        setSceneIdx((prev) => Math.min(scenes.length - 1, prev + 1));
        setOpened(false);
        setProgressPct(0);
      } else if (e.key === 'ArrowLeft' && safeSceneIdx > 0) {
        setSceneIdx((prev) => Math.max(0, prev - 1));
        setOpened(false);
        setProgressPct(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, safeSceneIdx, scenes.length]);

  const fireMoodBurst = useCallback(
    (mood: SceneTimelineEntry['mood']) => {
      const fxList: MagicalEffectType[] =
        mood === 'romantic'
          ? ['roses', 'petals', 'hearts']
          : mood === 'funny'
            ? ['confetti', 'balloons', 'sparkles']
            : mood === 'horror'
              ? ['sparkles', 'stars']
              : ['sparkles', 'fireworks', 'butterflies'];
      fxList.forEach((fx, idx) => {
        window.setTimeout(() => {
          triggerEffect(fx, 24 + idx * 24, 42);
        }, idx * 90);
      });
    },
    [triggerEffect],
  );

  const handleTapBox = useCallback(() => {
    setOpened(true);
    if (currentScene.soundEffect && currentScene.soundEffect !== 'none') {
      soundSynth.playEffectSound(currentScene.soundEffect, soundVolume, soundMuted);
    }
    fireMoodBurst(currentScene.mood);
  }, [currentScene.soundEffect, currentScene.mood, soundVolume, soundMuted, fireMoodBurst]);

  // Multi-scene auto-playback timer
  useEffect(() => {
    if (!isOpen || !isAutoPlaying) {
      return;
    }
    setOpened(false);
    setProgressPct(0);

    const openTimer = window.setTimeout(() => {
      setOpened(true);
      fireMoodBurst(currentScene.mood);
    }, 650);

    const totalMs = Math.max(2500, (currentScene.durationSec || 6) * 1000);
    const startedAt = Date.now();

    const tick = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - startedAt) / totalMs) * 100);
      setProgressPct(pct);
      if (pct >= 100) {
        window.clearInterval(tick);
        if (safeSceneIdx < scenes.length - 1) {
          setSceneIdx((idx) => idx + 1);
        } else {
          setIsAutoPlaying(false);
        }
      }
    }, 80);

    return () => {
      window.clearTimeout(openTimer);
      window.clearInterval(tick);
    };
  }, [isOpen, isAutoPlaying, safeSceneIdx, currentScene.id, currentScene.durationSec, currentScene.mood, scenes.length, fireMoodBurst]);

  const handleToggleNativeFullscreen = () => {
    const el = stageRef.current;
    if (!el || typeof document === 'undefined') return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    } else if (el.requestFullscreen) {
      void el.requestFullscreen().catch(() => {});
    }
  };

  const handleReplayAll = () => {
    setIsAutoPlaying(false);
    setSceneIdx(0);
    setOpened(false);
    setProgressPct(0);
  };

  if (!isOpen) return null;

  const recipient = store.welcome.recipientName?.trim();
  const creator = store.welcome.creatorName?.trim();

  return (
    <div
      ref={stageRef}
      data-testid="fullscreen-gift-experience"
      style={{
        background:
          cinematicSettings.studioBackdropColor && currentScene.mood === 'magical'
            ? `${moodMeta.backdropGradient}`
            : moodMeta.backdropGradient,
      }}
      className="fixed inset-0 z-[75] flex h-[100dvh] w-full flex-col overflow-hidden text-white"
    >
      {/* Top Floating Cinema Bar */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/30 px-3 py-2.5 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            data-testid="cinema-back-btn"
            onClick={onClose}
            aria-label="Back to gift view"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <div className="min-w-0 px-2">
            <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-amber-200/90">
              {scenes.length > 1
                ? `Scene ${safeSceneIdx + 1} of ${scenes.length} · ${moodMeta.emoji} ${currentScene.title}`
                : `${moodMeta.emoji} ${currentScene.title}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={soundMuted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
            >
              {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          )}

          {cinematicSettings.allowReplay !== false && (
            <button
              type="button"
              data-testid="cinema-replay-btn"
              onClick={handleReplayAll}
              aria-label="Replay 3D surprise"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Replay</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleNativeFullscreen}
            aria-label={isNativeFullscreen ? 'Exit browser fullscreen' : 'Enter browser fullscreen'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
          >
            {isNativeFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            data-testid="cinema-close-btn"
            onClick={onClose}
            aria-label="Close Full-Screen Cinema"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Auto-play Scene Progress Bar */}
      {scenes.length > 1 && (
        <div className="h-1 w-full bg-white/10">
          <div
            className="h-full bg-amber-300 transition-all duration-100"
            style={{ width: `${isAutoPlaying ? progressPct : ((safeSceneIdx + (opened ? 1 : 0.35)) / scenes.length) * 100}%` }}
          />
        </div>
      )}

      {/* Main Responsive Stage (Portrait + Landscape) */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-3 py-3 sm:px-6 lg:flex-row lg:gap-8 lg:overflow-hidden">
        {/* Interactive WebGL 3D Box Stage */}
        <div className="w-full max-w-xl lg:w-7/12">
          <MagicalGift3DCanvas
            config={sceneBoxConfig}
            opened={opened}
            onOpenGift={handleTapBox}
            interactive
            showHint={false}
            fogEnabled={Boolean(cinematicSettings.fogEnabled || currentScene.mood === 'horror')}
            fogIntensity={
              cinematicSettings.fogIntensity ?? (currentScene.mood === 'horror' ? 0.55 : 0.35)
            }
            moodOverride={currentScene.mood}
            heightClassName="h-[44dvh] sm:h-[52dvh] lg:h-[65dvh]"
          />
        </div>

        {/* Scene Storytelling & Controls Panel */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentScene.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3 }}
            className="w-full max-w-lg rounded-3xl border border-white/15 bg-black/40 p-4 sm:p-6 text-center backdrop-blur-md lg:w-5/12 lg:text-left"
          >
            {(recipient || creator) && (
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200/90">
                {recipient ? `For ${recipient}` : ''}
                {recipient && creator ? ' · ' : ''}
                {creator ? `From ${creator}` : ''}
              </p>
            )}

            <h2 className="mt-1 font-serif text-2xl font-semibold text-white sm:text-3xl">
              {currentScene.headline || store.welcome.title}
            </h2>

            {currentScene.message && (
              <p className="mt-2 text-sm leading-relaxed text-white/85 sm:text-base">
                {currentScene.message}
              </p>
            )}

            {currentScene.objects.length > 0 && (
              <div className="mt-3 flex flex-wrap justify-center gap-1.5 lg:justify-start">
                {currentScene.objects.map((obj) => {
                  const meta = SCENE_OBJECT_CATALOG.find((c) => c.type === obj.type);
                  return (
                    <span
                      key={obj.id}
                      className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/95"
                    >
                      <span>{meta?.emoji ?? '✨'}</span>
                      <span>{obj.label}</span>
                    </span>
                  );
                })}
              </div>
            )}

            {/* Interactive Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
              <button
                type="button"
                data-testid="cinema-open-box-btn"
                onClick={opened ? () => setOpened(false) : handleTapBox}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-amber-400 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-950 shadow-lg transition hover:bg-amber-300"
              >
                <Gift className="h-4 w-4" />
                <span>
                  {opened
                    ? 'Close Gift Box'
                    : baseBox.openButtonLabel || 'Tap to Unwrap 3D Gift'}
                </span>
              </button>

              {scenes.length > 1 && (
                <button
                  type="button"
                  data-testid="cinema-autoplay-btn"
                  onClick={() => setIsAutoPlaying((prev) => !prev)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
                >
                  {isAutoPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isAutoPlaying ? 'Pause Story' : 'Auto-Play Scenes'}</span>
                </button>
              )}
            </div>

            {scenes.length > 1 && (
              <div className="mt-3 flex items-center justify-center gap-2 lg:justify-start">
                <button
                  type="button"
                  disabled={safeSceneIdx === 0}
                  onClick={() => {
                    setIsAutoPlaying(false);
                    setSceneIdx((idx) => Math.max(0, idx - 1));
                    setOpened(false);
                    setProgressPct(0);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Prev Scene</span>
                </button>
                <button
                  type="button"
                  disabled={safeSceneIdx >= scenes.length - 1}
                  onClick={() => {
                    setIsAutoPlaying(false);
                    setSceneIdx((idx) => Math.min(scenes.length - 1, idx + 1));
                    setOpened(false);
                    setProgressPct(0);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                >
                  <span>Next Scene</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="mt-4 border-t border-white/15 pt-3">
              <button
                type="button"
                data-testid="cinema-enter-chapters-btn"
                onClick={() => {
                  onClose();
                  onEnterKeepsakeChapters?.();
                }}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/15 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/25"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                <span>Open Keepsake Messages, Photos &amp; Letters</span>
              </button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
