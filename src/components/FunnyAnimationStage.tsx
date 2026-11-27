import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, FastForward, Laugh, RotateCcw, X } from 'lucide-react';
import type { FunnyAnimationId, FunnyCharacterId } from '../types/gift';
import { FUNNY_ANIMATION_OPTIONS, FUNNY_CHARACTER_OPTIONS } from '../utils/backgroundPresets';

interface Props {
  animationId: FunnyAnimationId;
  characterId?: FunnyCharacterId;
  speed?: number;
  title?: string;
  showSkip?: boolean;
  lightweightMode?: boolean;
  onSkip?: () => void;
  onReplay?: () => void;
  onBack?: () => void;
  onClose?: () => void;
}

const CHARACTER_STAGE_LABELS: Record<FunnyAnimationId, string> = {
  none: 'Ta-da!',
  'jack-in-box': 'BOING! Surprise inside!',
  'dancing-character': 'Happy dance time!',
  'funny-face-surprise': 'Bleeeeh! Gotcha!',
  'slip-bounce-spin': 'Whoooopsie-daisy bounce!',
  'flying-objects': 'Incoming comedy chaos!',
  'laughing-chorus': 'HAHAHAHA!',
  'playful-pet': 'Zoomies activated!',
  'confetti-blast': 'KABOOM! Party confetti!',
  'celebration-dance': 'Dance troupe incoming!',
  'silly-envelope': 'Catch the wiggling letter!',
};

export const FunnyAnimationStage: React.FC<Props> = ({
  animationId,
  characterId = 'giggle-bear',
  speed = 1,
  title,
  showSkip = false,
  lightweightMode = false,
  onSkip,
  onReplay,
  onBack,
  onClose,
}) => {
  const safeSpeed = Math.max(0.5, Math.min(2, speed));
  const dur = (base: number) => Math.max(0.22, base / safeSpeed);

  const char =
    FUNNY_CHARACTER_OPTIONS.find((c) => c.id === characterId) ?? FUNNY_CHARACTER_OPTIONS[0];
  const animMeta =
    FUNNY_ANIMATION_OPTIONS.find((a) => a.id === animationId) ?? FUNNY_ANIMATION_OPTIONS[0];

  const caption = title?.trim() || CHARACTER_STAGE_LABELS[animationId] || 'Surprise!';
  const ambientDoodles = lightweightMode ? ['✨', '🎉'] : ['🎈', '✨', '🎊', '⭐', '😂', '🎉'];

  return (
    <div className="relative overflow-hidden rounded-3xl border border-amber-300/80 bg-gradient-to-br from-amber-50 via-rose-50 to-indigo-50 p-6 text-center shadow-inner">
      {(onBack || onClose) && (
        <div className="relative z-20 mb-2 flex items-center justify-between gap-2">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-amber-300 bg-white/90 px-3 py-1 text-xs font-semibold text-amber-950 shadow-2xs hover:bg-amber-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <span />
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close animation stage"
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full border border-amber-300 bg-white/90 text-amber-950 shadow-2xs hover:bg-amber-50"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Ambient bouncing background doodles */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {ambientDoodles.map((em, i) => (
          <motion.span
            key={i}
            initial={{ y: 20, opacity: 0 }}
            animate={
              lightweightMode
                ? { opacity: 0.7 }
                : {
                    y: [18, -24, 18],
                    x: [0, i % 2 === 0 ? 12 : -12, 0],
                    rotate: [0, i % 2 === 0 ? 18 : -18, 0],
                    opacity: [0.45, 0.95, 0.45],
                  }
            }
            transition={{
              duration: dur(1.8 + i * 0.2),
              repeat: lightweightMode ? 0 : Infinity,
              ease: 'easeInOut',
            }}
            style={{ left: `${10 + i * 16}%`, top: i % 2 === 0 ? '14%' : '70%' }}
            className="absolute text-xl select-none"
          >
            {em}
          </motion.span>
        ))}
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center min-h-[190px]">
        {animationId === 'jack-in-box' && (
          <div className="relative flex flex-col items-center">
            <motion.div
              initial={{ scaleY: 0.1, y: 40, opacity: 0 }}
              animate={{
                scaleY: [0.2, 1.18, 0.92, 1],
                y: [36, -14, 4, 0],
                rotate: [0, -10, 10, -4, 0],
                opacity: 1,
              }}
              transition={{ duration: dur(0.85), ease: 'easeOut' }}
              className="flex flex-col items-center"
            >
              <div
                className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white text-5xl shadow-xl"
                style={{ backgroundColor: char.primaryColor }}
              >
                {char.emoji}
              </div>
              <div className="h-6 w-3 rounded-full bg-amber-400 border border-amber-600" />
            </motion.div>
            <div className="mt-1 flex h-12 w-24 items-center justify-center rounded-xl border-2 border-amber-500 bg-rose-500 text-white font-bold text-xs shadow-md">
              SURPRISE!
            </div>
          </div>
        )}

        {animationId === 'dancing-character' && (
          <motion.div
            animate={{
              x: [-16, 16, -16],
              y: [0, -16, 0, -12, 0],
              rotate: [-14, 14, -14],
              scale: [1, 1.1, 0.95, 1.1, 1],
            }}
            transition={{ duration: dur(1.1), repeat: Infinity, ease: 'easeInOut' }}
            className="flex items-center gap-3"
          >
            <span className="text-3xl">🎶</span>
            <div
              className="flex h-24 w-24 items-center justify-center rounded-3xl border-4 border-white text-6xl shadow-xl"
              style={{ backgroundColor: char.accentColor }}
            >
              {char.emoji}
            </div>
            <span className="text-3xl">🎵</span>
          </motion.div>
        )}

        {animationId === 'funny-face-surprise' && (
          <motion.div
            initial={{ scale: 0.2, rotate: -35 }}
            animate={{
              scale: [0.3, 1.32, 0.94, 1.1, 1],
              rotate: [-25, 14, -10, 4, 0],
            }}
            transition={{ duration: dur(0.95), ease: 'easeOut' }}
            className="flex items-center gap-3"
          >
            <span className="text-6xl select-none">😜</span>
            <span className="text-6xl select-none">{char.emoji}</span>
            <span className="text-6xl select-none">🤪</span>
          </motion.div>
        )}

        {animationId === 'slip-bounce-spin' && (
          <motion.div
            initial={{ x: -90, rotate: -180, scale: 0.6 }}
            animate={{
              x: [-80, 0, 22, 0],
              y: [0, -45, 0, -18, 0],
              rotate: [-180, 360, 345, 360],
              scale: [0.7, 1.15, 0.9, 1],
            }}
            transition={{ duration: dur(1.1), ease: 'easeOut' }}
            className="flex items-center gap-2"
          >
            <span className="text-3xl">🍌</span>
            <div
              className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-amber-300 text-6xl shadow-xl"
              style={{ backgroundColor: char.primaryColor }}
            >
              {char.emoji}
            </div>
            <span className="text-3xl">💫</span>
          </motion.div>
        )}

        {animationId === 'flying-objects' && (
          <div className="flex items-center justify-center gap-3">
            {['🦆', '🧁', char.emoji, '🎈', '🎺'].map((obj, idx) => (
              <motion.span
                key={idx}
                initial={{ y: 50, opacity: 0 }}
                animate={{
                  y: [20, -26 - (idx % 2) * 14, 12],
                  rotate: [0, idx % 2 === 0 ? 22 : -22, 0],
                  opacity: 1,
                }}
                transition={{
                  duration: dur(0.9 + idx * 0.12),
                  repeat: Infinity,
                  repeatType: 'reverse',
                }}
                className="text-5xl select-none"
              >
                {obj}
              </motion.span>
            ))}
          </div>
        )}

        {animationId === 'laughing-chorus' && (
          <div className="flex items-center gap-2">
            {['🤣', '😂', char.emoji, '😆', '😹'].map((face, i) => (
              <motion.span
                key={i}
                animate={{
                  y: [0, -16, 0],
                  scale: [1, 1.24, 1],
                  rotate: [0, i % 2 === 0 ? -12 : 12, 0],
                }}
                transition={{
                  duration: dur(0.55),
                  delay: i * 0.08,
                  repeat: Infinity,
                }}
                className="text-4xl sm:text-5xl select-none"
              >
                {face}
              </motion.span>
            ))}
          </div>
        )}

        {animationId === 'playful-pet' && (
          <motion.div
            animate={{
              x: [-70, 70, -40, 25, 0],
              y: [0, -28, 0, -20, 0],
              scaleX: [1, 1, -1, 1, 1],
            }}
            transition={{ duration: dur(1.3), ease: 'easeInOut' }}
            className="flex items-center gap-2"
          >
            <span className="text-3xl">🐾</span>
            <span className="text-7xl select-none">{char.emoji}</span>
            <span className="text-3xl">💨</span>
          </motion.div>
        )}

        {animationId === 'confetti-blast' && (
          <div className="relative flex flex-col items-center">
            <motion.div
              initial={{ scale: 0.3 }}
              animate={{ scale: [0.4, 1.35, 1], rotate: [0, -12, 12, 0] }}
              transition={{ duration: dur(0.75) }}
              className="flex items-center gap-2"
            >
              <span className="text-5xl">🎉</span>
              <span className="text-7xl">{char.emoji}</span>
              <span className="text-5xl">🥳</span>
            </motion.div>
          </div>
        )}

        {animationId === 'celebration-dance' && (
          <div className="flex items-end gap-3">
            {['🕺', char.emoji, '💃', '🥳'].map((dancer, i) => (
              <motion.span
                key={i}
                animate={{
                  y: [0, -20, 0],
                  rotate: [-12, 12, -12],
                }}
                transition={{
                  duration: dur(0.65),
                  delay: i * 0.12,
                  repeat: Infinity,
                }}
                className="text-5xl select-none"
              >
                {dancer}
              </motion.span>
            ))}
          </div>
        )}

        {(animationId === 'silly-envelope' || animationId === 'none') && (
          <motion.div
            animate={{
              x: [-14, 14, -10, 10, 0],
              rotate: [-12, 12, -8, 8, 0],
              scale: [1, 1.15, 0.96, 1.1, 1],
            }}
            transition={{ duration: dur(0.9), repeat: Infinity }}
            className="flex items-center gap-2"
          >
            <span className="text-6xl select-none">💌</span>
            <span className="text-5xl select-none">{char.emoji}</span>
          </motion.div>
        )}

        <div className="mt-4 space-y-1">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3.5 py-1 text-xs font-bold text-rose-800 shadow-sm">
            <Laugh className="h-3.5 w-3.5 text-amber-600" />
            <span>{caption}</span>
          </p>
          <p className="text-[11px] font-medium text-rose-900/70">
            {animMeta.badge} {animMeta.label} · {char.label}
          </p>
        </div>

        {(showSkip || onReplay) && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {showSkip && onSkip && (
              <button
                type="button"
                onClick={onSkip}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--t-accent)] px-4 py-1.5 text-xs font-semibold text-[var(--t-accent-contrast)] shadow-md hover:opacity-95"
              >
                <FastForward className="h-3.5 w-3.5" />
                <span>Open Gift Now</span>
              </button>
            )}
            {onReplay && (
              <button
                type="button"
                onClick={onReplay}
                className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white/90 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-50"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Replay Comedy</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
