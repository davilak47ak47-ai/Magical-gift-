import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import type { CelebrationEffectsConfig, MagicalEffectType } from '../types/gift';

export interface ActiveBurst {
  id: string;
  type: MagicalEffectType;
  originX: number; // viewport % (0..100)
  originY: number; // viewport % (0..100)
}

interface Props {
  bursts: ActiveBurst[];
  effectsConfig?: CelebrationEffectsConfig;
  lightweightMode?: boolean;
}

const PALETTE = ['#F6DDE5', '#C58B86', '#E8DDF5', '#D8B878', '#653B4A', '#FF80A6', '#65C8A3'];

function HeartGlyph({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true">
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  );
}

function StarGlyph({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true">
      <path d="M12 2L14.4 9.2L22 12L14.4 14.8L12 22L9.6 14.8L2 12L9.6 9.2L12 2Z" />
    </svg>
  );
}

function PetalGlyph({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true">
      <path d="M12 2C16.5 6 19 11.5 16.5 17C14.8 20.5 9.2 20.5 7.5 17C5 11.5 7.5 6 12 2Z" />
    </svg>
  );
}

function RoseGlyph({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <circle cx="14" cy="12" r="8" fill={color} />
      <path d="M9 11C9 8 19 8 19 11C19 15 16 17 14 17C12 17 9 15 9 11Z" fill="#FF92AF" />
      <path d="M14 20V26" stroke="#4D8A65" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M14 22C10 22 8 19.5 8 19.5" stroke="#4D8A65" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function ButterflyGlyph({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M13 14C8 6 2 7 4 13C5.5 17 10 17 13 14Z" fill={color} />
      <path d="M15 14C20 6 26 7 24 13C22.5 17 18 17 15 14Z" fill={color} />
      <path d="M13 15C9 17 6 22 9 24C11 25 13 21 13 15Z" fill="#D8B878" />
      <path d="M15 15C19 17 22 22 19 24C17 25 15 21 15 15Z" fill="#D8B878" />
    </svg>
  );
}

function BalloonGlyph({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size * 1.45} viewBox="0 0 28 42" fill="none" aria-hidden="true">
      <ellipse cx="14" cy="14" rx="11" ry="13.5" fill={color} stroke="#D8B878" strokeWidth="1" />
      <ellipse cx="10.5" cy="10" rx="3" ry="5" fill="#FFF9F2" fillOpacity="0.45" />
      <path d="M14 28 C12 32, 16 36, 14 41" stroke="#C58B86" strokeWidth="1" />
    </svg>
  );
}

function isBurstEnabled(type: MagicalEffectType, cfg?: CelebrationEffectsConfig): boolean {
  if (!cfg) return true;
  switch (type) {
    case 'petals':
      return cfg.petals;
    case 'roses':
      return cfg.roses;
    case 'butterflies':
      return cfg.butterflies;
    case 'hearts':
      return cfg.hearts;
    case 'balloons':
      return cfg.balloons;
    case 'confetti':
      return cfg.confetti;
    case 'fireworks':
      return cfg.fireworks;
    case 'sparkles':
    case 'stars':
      return cfg.sparkles;
    case 'ribbons':
      return cfg.ribbons;
    case 'light':
      return true;
  }
}

export const MagicalEffectsOverlay: React.FC<Props> = ({
  bursts,
  effectsConfig,
  lightweightMode = false,
}) => {
  const prefersReduced =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const isLight = Boolean(lightweightMode || effectsConfig?.lightweightMode || prefersReduced);

  const densityMultiplier = isLight
    ? 0.35
    : effectsConfig?.intensity === 'gentle'
      ? 0.65
      : effectsConfig?.intensity === 'festive'
        ? 1.35
        : 1;

  const filtered = bursts.filter((b) => isBurstEnabled(b.type, effectsConfig));
  const visibleBursts = isLight ? filtered.slice(-2) : filtered.slice(-4);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
      aria-hidden="true"
    >
      <AnimatePresence>
        {visibleBursts.map((burst) => {
          if (burst.type === 'light') {
            return (
              <motion.div
                key={burst.id}
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: [0, 0.75, 0], scale: [0.4, 1.8, 2.3] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.25, ease: 'easeOut' }}
                style={{
                  left: `${burst.originX}%`,
                  top: `${burst.originY}%`,
                  transform: 'translate(-50%, -50%)',
                  background:
                    'radial-gradient(circle, rgba(216,184,120,0.6) 0%, rgba(246,221,229,0.35) 42%, transparent 72%)',
                }}
                className="absolute h-72 w-72 rounded-full"
              />
            );
          }

          const baseCount =
            burst.type === 'balloons'
              ? 8
              : burst.type === 'fireworks' || burst.type === 'confetti'
                ? 16
                : 11;
          const count = Math.max(4, Math.round(baseCount * densityMultiplier));
          const items = Array.from({ length: count }, (_, idx) => {
            const seed = (idx * 137.5) % 360;
            const rad = (seed * Math.PI) / 180;
            const color = PALETTE[idx % PALETTE.length];
            const spread = 90 + (idx % 4) * 38;
            return { idx, seed, rad, color, spread };
          });

          return (
            <div key={burst.id} className="absolute inset-0">
              {items.map(({ idx, rad, color, spread }) => {
                if (burst.type === 'balloons') {
                  const startX = 12 + ((idx * 11) % 76);
                  return (
                    <motion.div
                      key={`${burst.id}-${idx}`}
                      initial={{ opacity: 0, y: 0, x: 0, scale: 0.75 }}
                      animate={{
                        opacity: [0, 0.95, 0.95, 0],
                        y: -780,
                        x: Math.sin(idx) * 45,
                        scale: 1,
                      }}
                      transition={{
                        duration: 3.1 + (idx % 3) * 0.45,
                        delay: (idx % 4) * 0.1,
                        ease: 'easeOut',
                      }}
                      style={{ left: `${startX}%`, bottom: '-60px' }}
                      className="absolute"
                    >
                      <BalloonGlyph color={color} size={28 + (idx % 3) * 6} />
                    </motion.div>
                  );
                }

                if (burst.type === 'petals' || burst.type === 'roses' || burst.type === 'ribbons') {
                  const startX = 8 + ((idx * 9.5) % 84);
                  return (
                    <motion.div
                      key={`${burst.id}-${idx}`}
                      initial={{ opacity: 0, y: -30, x: 0, rotate: 0 }}
                      animate={{
                        opacity: [0, 0.94, 0.9, 0],
                        y: 650,
                        x: (idx % 2 === 0 ? 1 : -1) * (35 + (idx % 3) * 20),
                        rotate: 220 + idx * 35,
                      }}
                      transition={{
                        duration: 2.8 + (idx % 3) * 0.35,
                        delay: (idx % 5) * 0.08,
                        ease: 'easeInOut',
                      }}
                      style={{ left: `${startX}%`, top: '-20px' }}
                      className="absolute"
                    >
                      {burst.type === 'roses' ? (
                        <RoseGlyph color={idx % 2 === 0 ? '#C94A6A' : '#E87394'} size={22 + (idx % 3) * 4} />
                      ) : burst.type === 'ribbons' ? (
                        <div
                          style={{ backgroundColor: color }}
                          className="h-5 w-2 rounded-full opacity-90 shadow-xs"
                        />
                      ) : (
                        <PetalGlyph color={idx % 3 === 0 ? '#653B4A' : '#F6DDE5'} size={18 + (idx % 3) * 4} />
                      )}
                    </motion.div>
                  );
                }

                if (burst.type === 'butterflies') {
                  const startX = 14 + ((idx * 13) % 72);
                  return (
                    <motion.div
                      key={`${burst.id}-${idx}`}
                      initial={{ opacity: 0, y: 0, x: 0, scale: 0.7 }}
                      animate={{
                        opacity: [0, 1, 0.95, 0],
                        y: -360 - (idx % 3) * 65,
                        x: (idx % 2 === 0 ? 1 : -1) * (60 + (idx % 4) * 25),
                        rotate: [0, -14, 14, -8, 0],
                        scale: [0.7, 1.15, 0.95],
                      }}
                      transition={{
                        duration: 2.6 + (idx % 3) * 0.35,
                        delay: (idx % 4) * 0.08,
                        ease: 'easeInOut',
                      }}
                      style={{ left: `${startX}%`, top: `${burst.originY}%` }}
                      className="absolute"
                    >
                      <ButterflyGlyph color={idx % 2 === 0 ? '#B589F5' : '#F292B6'} size={24 + (idx % 3) * 4} />
                    </motion.div>
                  );
                }

                const dx = Math.cos(rad) * spread;
                const dy =
                  burst.type === 'hearts'
                    ? -Math.abs(Math.sin(rad) * spread) - 45
                    : Math.sin(rad) * spread;

                return (
                  <motion.div
                    key={`${burst.id}-${idx}`}
                    initial={{ opacity: 0, x: 0, y: 0, scale: 0.4, rotate: 0 }}
                    animate={{
                      opacity: [0, 1, 0],
                      x: dx,
                      y: dy,
                      scale: [0.4, 1.15, 0.65],
                      rotate: burst.type === 'sparkles' || burst.type === 'stars' ? 140 : (idx % 2 === 0 ? 22 : -22),
                    }}
                    transition={{
                      duration: burst.type === 'fireworks' ? 1.25 : 1.05,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{
                      left: `${burst.originX}%`,
                      top: `${burst.originY}%`,
                    }}
                    className="absolute"
                  >
                    {burst.type === 'hearts' ? (
                      <HeartGlyph color={idx % 2 === 0 ? '#C58B86' : '#653B4A'} size={16 + (idx % 3) * 4} />
                    ) : burst.type === 'confetti' ? (
                      <div
                        style={{ backgroundColor: color }}
                        className={`h-2.5 ${idx % 2 === 0 ? 'w-4' : 'w-2.5 rounded-full'} shadow-xs`}
                      />
                    ) : burst.type === 'fireworks' ? (
                      <StarGlyph color="#D8B878" size={14 + (idx % 3) * 5} />
                    ) : (
                      <StarGlyph
                        color={burst.type === 'stars' ? '#D8B878' : color}
                        size={13 + (idx % 3) * 4}
                      />
                    )}
                  </motion.div>
                );
              })}
            </div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
