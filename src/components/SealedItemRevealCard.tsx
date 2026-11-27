import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Gift, Heart, Laugh, Mail, Play, RotateCcw, Sparkles, X } from 'lucide-react';
import type {
  FunnyEffectsConfig,
  ItemOpenConfig,
  MagicalEffectType,
  RevealAnimationStyle,
  StickerPlacement,
} from '../types/gift';
import { soundSynth } from '../utils/soundSynth';
import { FunnyAnimationStage } from './FunnyAnimationStage';
import { InteractiveStickerLayer } from './StickerGalleryPicker';

interface Props {
  title: string;
  subtitle?: string;
  badge?: string;
  openConfig?: ItemOpenConfig;
  funnyMode?: FunnyEffectsConfig;
  stickers?: StickerPlacement[];
  sfxVolume?: number;
  sfxMuted?: boolean;
  defaultOpen?: boolean;
  allowToggleClose?: boolean;
  lightweightMode?: boolean;
  onClose?: () => void;
  onTriggerEffect?: (type: MagicalEffectType, x?: number, y?: number) => void;
  onOpened?: () => void;
  children: (typingComplete: boolean) => React.ReactNode;
}

const ICON_MAP = {
  gift: Gift,
  mail: Mail,
  heart: Heart,
  sparkles: Sparkles,
  play: Play,
  laugh: Laugh,
};

export const SealedItemRevealCard: React.FC<Props> = ({
  title,
  subtitle,
  badge = 'Sealed Gift',
  openConfig,
  funnyMode,
  stickers,
  sfxVolume = 0.75,
  sfxMuted = false,
  defaultOpen = false,
  allowToggleClose = true,
  lightweightMode = false,
  onClose,
  onTriggerEffect,
  onOpened,
  children,
}) => {
  const [stage, setStage] = useState<'sealed' | 'funny-intro' | 'revealed'>(
    defaultOpen ? 'revealed' : 'sealed',
  );
  const [typingReady, setTypingReady] = useState(true);
  const introTimerRef = useRef<number | null>(null);

  const animationStyle: RevealAnimationStyle = openConfig?.animation || 'ribbon-unfold';
  const btn = openConfig?.button;
  const effectiveFunnyAnim =
    openConfig?.funnyAnimation && openConfig.funnyAnimation !== 'none'
      ? openConfig.funnyAnimation
      : funnyMode?.enabled && funnyMode.defaultAnimation !== 'none'
        ? funnyMode.defaultAnimation
        : 'none';
  const effectiveCharacter =
    openConfig?.funnyCharacter || funnyMode?.character || 'giggle-bear';
  const effectiveSpeed = openConfig?.funnySpeed ?? funnyMode?.speed ?? 1;
  const effectiveFunnySound =
    openConfig?.funnySound ||
    (effectiveFunnyAnim !== 'none'
      ? funnyMode?.defaultSound || 'comical-surprise'
      : 'chime');

  const IconComp = ICON_MAP[btn?.icon || (effectiveFunnyAnim !== 'none' ? 'laugh' : 'sparkles')] || Sparkles;

  useEffect(() => {
    return () => {
      if (introTimerRef.current !== null) {
        window.clearTimeout(introTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (stage !== 'revealed' || !openConfig?.typingReveal) {
      setTypingReady(true);
      return;
    }
    setTypingReady(false);
    const t = window.setTimeout(() => setTypingReady(true), lightweightMode ? 180 : 360);
    return () => window.clearTimeout(t);
  }, [stage, openConfig?.typingReveal, lightweightMode]);

  const finishReveal = () => {
    if (introTimerRef.current !== null) {
      window.clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
    setStage('revealed');
    const soundId = openConfig?.soundEffect || 'chime';
    const timing = openConfig?.soundTiming || 'on-open';
    if (timing === 'on-open' && soundId !== 'none') {
      soundSynth.playEffectSound(
        soundId,
        openConfig?.sfxVolume ?? sfxVolume,
        sfxMuted,
        openConfig?.customAudioUrl || openConfig?.customAudioServerUrl,
      );
    }
    onTriggerEffect?.('sparkles', 50, 48);
    if (animationStyle === 'ribbon-unfold' || animationStyle === 'box-3d') {
      onTriggerEffect?.('petals', 50, 22);
    } else if (animationStyle === 'curtain-pop') {
      onTriggerEffect?.('confetti', 50, 35);
    }
    onOpened?.();
  };

  const handleOpen = () => {
    if (effectiveFunnyAnim !== 'none' && openConfig?.funnyDelayReveal !== false) {
      setStage('funny-intro');
      if (effectiveFunnySound !== 'none') {
        soundSynth.playEffectSound(
          effectiveFunnySound,
          openConfig?.sfxVolume ?? sfxVolume,
          sfxMuted,
          openConfig?.customAudioUrl || openConfig?.customAudioServerUrl,
        );
      }
      onTriggerEffect?.('confetti', 50, 42);
      if (funnyMode?.combineWithLuxury !== false) {
        onTriggerEffect?.('hearts', 48, 52);
      }
      const delayMs = Math.round((funnyMode?.delayBeforeRevealMs ?? 1350) / Math.max(0.6, effectiveSpeed));
      introTimerRef.current = window.setTimeout(() => {
        finishReveal();
      }, delayMs);
      return;
    }

    finishReveal();
  };

  const handleCloseReveal = () => {
    if (introTimerRef.current !== null) {
      window.clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
    if (allowToggleClose) {
      setStage('sealed');
    } else if (onClose) {
      onClose();
    } else {
      setStage('sealed');
    }
  };

  const buttonShapeClass =
    btn?.shape === 'rounded'
      ? 'rounded-xl'
      : btn?.shape === 'luxury-frame'
        ? 'rounded-lg border-2 border-[var(--t-gold)]'
        : 'rounded-full';

  const buttonAnimClass =
    btn?.animation === 'pulse' && !lightweightMode
      ? 'animate-pulse'
      : btn?.animation === 'float'
        ? 'hover:-translate-y-0.5 transition-transform'
        : '';

  if (stage === 'sealed') {
    return (
      <div className="vellum-card relative flex flex-col items-center justify-center overflow-hidden rounded-3xl border border-[var(--t-border)] px-6 py-8 text-center transition-all hover:border-[var(--t-gold)]">
        <InteractiveStickerLayer stickers={stickers ?? []} />

        <span className="relative z-20 inline-flex items-center gap-1.5 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-[var(--t-secondary)]">
          <Sparkles className="h-3 w-3 text-[var(--t-gold)]" />
          <span>{badge}</span>
        </span>

        {/* Wrapped Gift Visual Envelope/Box Silhouette */}
        <div className="relative z-20 my-5 flex h-24 w-36 flex-col items-center justify-center rounded-2xl border border-[var(--t-gold)]/70 bg-gradient-to-br from-[var(--t-surface)] to-[var(--t-surface-soft)] shadow-md">
          <div className="h-full w-4 bg-gradient-to-b from-[#D8B878]/55 via-[#F4E0AE]/70 to-[#D8B878]/55" />
          <div className="absolute inset-x-0 top-1/2 h-3.5 -translate-y-1/2 bg-gradient-to-r from-[#D8B878]/55 via-[#F4E0AE]/70 to-[#D8B878]/55" />
          <div className="absolute z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--t-gold)] bg-[var(--t-accent)] text-[var(--t-accent-contrast)] shadow">
            <IconComp className="h-4 w-4" />
          </div>
        </div>

        <h4 className="relative z-20 font-serif text-xl font-semibold text-[var(--t-accent)]">
          {title}
        </h4>
        {subtitle && (
          <p className="relative z-20 mt-1 max-w-sm text-xs text-[var(--t-text-muted)]">
            {subtitle}
          </p>
        )}

        <button
          type="button"
          onClick={handleOpen}
          style={btn?.color ? { backgroundColor: btn.color, color: '#FFFFFF' } : undefined}
          className={`relative z-20 mt-5 inline-flex min-h-[44px] items-center gap-2 ${buttonShapeClass} ${buttonAnimClass} bg-[var(--t-accent)] px-6 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-md hover:opacity-95`}
        >
          <IconComp className="h-3.5 w-3.5" />
          <span>{btn?.label?.trim() || 'Tap to Open Surprise'}</span>
        </button>
      </div>
    );
  }

  if (stage === 'funny-intro') {
    return (
      <FunnyAnimationStage
        animationId={effectiveFunnyAnim}
        characterId={effectiveCharacter}
        speed={effectiveSpeed}
        showSkip
        lightweightMode={lightweightMode}
        onSkip={finishReveal}
        onClose={handleCloseReveal}
      />
    );
  }

  return (
    <motion.div
      initial={
        lightweightMode
          ? { opacity: 0 }
          : animationStyle === 'card-flip'
            ? { opacity: 0, rotateY: 50, scale: 0.96 }
            : animationStyle === 'curtain-pop'
              ? { opacity: 0, scale: 0.92 }
              : { opacity: 0, y: 12, scale: 0.97 }
      }
      animate={{ opacity: 1, rotateY: 0, y: 0, scale: 1 }}
      transition={{ duration: lightweightMode ? 0.16 : 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="vellum-card relative overflow-hidden rounded-3xl border border-[var(--t-gold)]/75 p-5 sm:p-6 shadow-md"
    >
      <InteractiveStickerLayer stickers={stickers ?? []} />
      <div className="relative z-20">
        {(allowToggleClose || onClose) && (
          <div className="mb-3 flex justify-end">
            <button
              type="button"
              onClick={handleCloseReveal}
              aria-label={`Close ${title}`}
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center gap-1 rounded-full border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 text-[11px] font-medium text-[var(--t-accent)] shadow-2xs hover:border-[var(--t-gold)]"
            >
              <X className="h-3.5 w-3.5" />
              <span>{allowToggleClose ? 'Close' : 'Return'}</span>
            </button>
          </div>
        )}
        {children(typingReady)}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--t-border)]/70 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {openConfig?.soundEffect && openConfig.soundEffect !== 'none' && (
              <button
                type="button"
                onClick={() =>
                  soundSynth.playEffectSound(
                    openConfig.soundEffect,
                    openConfig.sfxVolume ?? sfxVolume,
                    sfxMuted,
                    openConfig.customAudioUrl || openConfig.customAudioServerUrl,
                  )
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--t-accent)] hover:bg-[var(--t-surface-soft)]"
              >
                <Play className="h-3 w-3" />
                <span>Play Reveal Sound</span>
              </button>
            )}
            {effectiveFunnyAnim !== 'none' && (
              <button
                type="button"
                onClick={handleOpen}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-100"
              >
                <Laugh className="h-3 w-3" />
                <span>Replay Comedy</span>
              </button>
            )}
          </div>

          {allowToggleClose && (
            <button
              type="button"
              onClick={() => setStage('sealed')}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-[var(--t-text-muted)] hover:bg-[var(--t-surface-soft)] hover:text-[var(--t-accent)]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Wrap Again</span>
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
};

