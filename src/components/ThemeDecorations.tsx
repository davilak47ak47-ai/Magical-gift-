import React from 'react';
import type { ThemeId } from '../types/gift';

export const ThemeCornerOrnament: React.FC<{
  theme: ThemeId;
  className?: string;
}> = ({ theme, className = 'w-8 h-8' }) => {
  if (theme === 'celestial-dreams') {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <path d="M4 40 V12 C4 7.5 7.5 4 12 4 H40" stroke="var(--t-gold)" strokeWidth="1.4" />
        <path
          d="M16 10 C12.5 11.2 10.5 14.5 11.2 18 C11.8 21 14.5 23.2 17.5 23.4 C15 21.8 14 18.8 14.6 15.8 C15 13.5 16.5 11.4 16 10 Z"
          fill="var(--t-gold)"
          fillOpacity="0.8"
        />
        <circle cx="25" cy="11" r="1.4" fill="var(--t-secondary)" />
        <circle cx="11" cy="28" r="1.2" fill="var(--t-gold)" />
      </svg>
    );
  }

  if (theme === 'enchanted-forest') {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <path d="M5 42 C5 18, 18 5, 42 5" stroke="var(--t-gold)" strokeWidth="1.4" strokeLinecap="round" />
        <path
          d="M10 26 C12 20, 17 16, 22 16 C20 21, 16 25, 10 26 Z"
          fill="var(--t-secondary)"
          fillOpacity="0.45"
          stroke="var(--t-accent)"
          strokeWidth="1"
        />
        <path
          d="M17 16 C20 11, 25 9, 30 9 C27 14, 23 17, 17 16 Z"
          fill="var(--t-gold)"
          fillOpacity="0.4"
          stroke="var(--t-accent)"
          strokeWidth="1"
        />
      </svg>
    );
  }

  if (theme === 'art-deco-romance') {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <path d="M4 42 V4 H42" stroke="var(--t-gold)" strokeWidth="1.6" />
        <path d="M10 34 V10 H34" stroke="var(--t-accent)" strokeWidth="1.1" strokeOpacity="0.7" />
        <path d="M4 16 H16 V4" stroke="var(--t-gold)" strokeWidth="1.2" />
        <rect x="7" y="7" width="4" height="4" fill="var(--t-gold)" />
      </svg>
    );
  }

  // Classic Keepsake
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M4 44 V14 C4 8.5 8.5 4 14 4 H44" stroke="var(--t-gold)" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M10 38 V18 C10 13.6 13.6 10 18 10 H38" stroke="var(--t-secondary)" strokeWidth="1" strokeOpacity="0.7" />
      <circle cx="10" cy="10" r="2.2" fill="var(--t-gold)" />
    </svg>
  );
};

export const ThemeHeroEmblem: React.FC<{ theme: ThemeId; className?: string }> = ({
  theme,
  className = 'w-32 h-32',
}) => {
  if (theme === 'celestial-dreams') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
        <circle cx="60" cy="60" r="52" stroke="var(--t-gold)" strokeWidth="1.3" strokeDasharray="3 5" />
        <circle cx="60" cy="60" r="42" stroke="var(--t-secondary)" strokeWidth="1" strokeOpacity="0.6" />
        <path
          d="M66 28 C50 30 38 44 40 62 C42 78 56 90 74 88 C62 84 54 73 54 60 C54 46 60 35 66 28 Z"
          fill="var(--t-gold)"
        />
        <path d="M78 40 L81 47 L88 50 L81 53 L78 60 L75 53 L68 50 L75 47 Z" fill="var(--t-secondary)" />
        <circle cx="84" cy="70" r="2.5" fill="var(--t-gold)" />
      </svg>
    );
  }

  if (theme === 'enchanted-forest') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
        <circle cx="60" cy="60" r="52" stroke="var(--t-gold)" strokeWidth="1.4" strokeDasharray="5 4" />
        <path d="M60 92 V32" stroke="var(--t-accent)" strokeWidth="2.2" strokeLinecap="round" />
        <path
          d="M60 72 C42 70 34 56 36 44 C48 44 58 54 60 72 Z"
          fill="var(--t-secondary)"
          fillOpacity="0.5"
          stroke="var(--t-accent)"
          strokeWidth="1.5"
        />
        <path
          d="M60 60 C78 58 86 44 84 32 C72 32 62 42 60 60 Z"
          fill="var(--t-gold)"
          fillOpacity="0.55"
          stroke="var(--t-accent)"
          strokeWidth="1.5"
        />
        <circle cx="60" cy="28" r="5" fill="var(--t-gold)" stroke="var(--t-accent)" strokeWidth="1.4" />
      </svg>
    );
  }

  if (theme === 'art-deco-romance') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
        <polygon points="60,8 112,60 60,112 8,60" stroke="var(--t-gold)" strokeWidth="1.6" />
        <polygon points="60,18 102,60 60,102 18,60" stroke="var(--t-accent)" strokeWidth="1.1" />
        <path
          d="M60 84 C60 84 35 66 35 48 C35 39 42 33 50 33 C55 33 58 36 60 39.5 C62 36 65 33 70 33 C78 33 85 39 85 48 C85 66 60 84 60 84 Z"
          fill="var(--t-accent)"
          stroke="var(--t-gold)"
          strokeWidth="1.8"
        />
      </svg>
    );
  }

  // Classic Keepsake Golden Heart Crest
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="52" stroke="var(--t-gold)" strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx="60" cy="60" r="44" stroke="var(--t-secondary)" strokeWidth="1" strokeOpacity="0.6" />
      <path
        d="M60 88 C60 88 30 68 30 47 C30 36.5 38.5 29 48 29 C53.8 29 58 32 60 36.2 C62 32 66.2 29 72 29 C81.5 29 90 36.5 90 47 C90 68 60 88 60 88 Z"
        fill="var(--t-gold)"
        stroke="var(--t-accent)"
        strokeWidth="1.6"
      />
      <path
        d="M60 76 C60 76 41 63 41 49 C41 42.5 46 38 52 38 C55.8 38 58.6 40 60 42.8 C61.4 40 64.2 38 68 38 C74 38 79 42.5 79 49 C79 63 60 76 60 76 Z"
        fill="#FFF9F2"
        fillOpacity="0.28"
      />
    </svg>
  );
};
