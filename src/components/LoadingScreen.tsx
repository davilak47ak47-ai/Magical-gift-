import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { GoldenFlower } from './LuxuryIcons';

interface Props {
  onComplete: () => void;
  fastSkip?: boolean;
}

const PARTICLES = [
  { x: '16%', y: '22%', size: 8, delay: 0 },
  { x: '82%', y: '24%', size: 6, delay: 0.3 },
  { x: '24%', y: '74%', size: 7, delay: 0.6 },
  { x: '76%', y: '70%', size: 9, delay: 0.2 },
  { x: '48%', y: '14%', size: 5, delay: 0.45 },
  { x: '52%', y: '86%', size: 6, delay: 0.5 },
];

export const LoadingScreen: React.FC<Props> = ({ onComplete, fastSkip = false }) => {
  const [progress, setProgress] = useState(fastSkip ? 100 : 0);

  useEffect(() => {
    if (fastSkip) {
      const quickTimer = window.setTimeout(onComplete, 60);
      return () => window.clearTimeout(quickTimer);
    }
    const start = Date.now();
    const duration = 280;
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (pct >= 100) {
        window.clearInterval(interval);
        window.setTimeout(onComplete, 80);
      }
    }, 25);
    return () => window.clearInterval(interval);
  }, [onComplete, fastSkip]);

  return (
    <motion.div
      data-testid="loading-screen"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.6, ease: 'easeInOut' } }}
      className="luxury-damask-bg fixed inset-0 z-50 flex flex-col items-center justify-center px-6"
    >
      {/* Floating hearts & glowing particles */}
      {PARTICLES.map((p, idx) => (
        <motion.div
          key={idx}
          initial={{ opacity: 0.2, y: 0 }}
          animate={{ opacity: [0.25, 0.85, 0.25], y: [-12, 8, -12] }}
          transition={{ duration: 3.4, delay: p.delay, repeat: Infinity, ease: 'easeInOut' }}
          style={{ left: p.x, top: p.y }}
          className="pointer-events-none absolute"
          aria-hidden="true"
        >
          {idx % 2 === 0 ? (
            <svg width={p.size * 2} height={p.size * 2} viewBox="0 0 24 24" fill="#C58B86" fillOpacity="0.45">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          ) : (
            <span
              style={{ width: p.size, height: p.size }}
              className="block rounded-full bg-[#D8B878] shadow-[0_0_14px_rgba(216,184,120,0.8)]"
            />
          )}
        </motion.div>
      ))}

      <div className="relative flex flex-col items-center text-center">
        {/* Soft glowing aura */}
        <div
          className="absolute -inset-10 rounded-full bg-gradient-to-tr from-[#F6DDE5]/70 via-[#E8DDF5]/50 to-[#D8B878]/30 blur-2xl"
          aria-hidden="true"
        />

        {/* Rotating Golden Flower + Center Emblem */}
        <div className="relative flex h-28 w-28 items-center justify-center rounded-full border border-[#D8B878]/60 bg-[#FFF9F2]/90 shadow-lg">
          <GoldenFlower className="animate-slow-spin h-20 w-20" />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="font-serif text-lg font-semibold italic text-[#FFF9F2]">M</span>
          </div>
        </div>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.5 }}
          className="mt-7 font-serif text-3xl font-semibold tracking-wide text-[#653B4A] sm:text-4xl"
        >
          The Magical Gift
        </motion.p>
        <p className="mt-2 text-xs font-medium tracking-[0.22em] uppercase text-[#C58B86]">
          Preparing Your Keepsake
        </p>

        {/* Smooth hairline progress bar */}
        <div className="mt-7 h-1.5 w-56 overflow-hidden rounded-full border border-[#D8B878]/40 bg-[#F6DDE5]/50">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#C58B86] via-[#D8B878] to-[#653B4A] transition-all duration-150 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </motion.div>
  );
};
