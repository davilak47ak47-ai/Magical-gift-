import type { SectionId } from '../types/gift';

interface IconProps {
  className?: string;
}

export function GoldenFlower({ className = 'w-16 h-16' }: IconProps) {
  return (
    <svg viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="goldPetal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F3DFAA" />
          <stop offset="50%" stopColor="#D8B878" />
          <stop offset="100%" stopColor="#B88E4A" />
        </linearGradient>
      </defs>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 50 50)`}>
          <path
            d="M50 10 C56 22, 58 34, 50 44 C42 34, 44 22, 50 10 Z"
            fill="url(#goldPetal)"
            fillOpacity="0.88"
            stroke="#653B4A"
            strokeOpacity="0.35"
            strokeWidth="0.8"
          />
        </g>
      ))}
      <circle cx="50" cy="50" r="10" fill="#653B4A" stroke="#D8B878" strokeWidth="2" />
      <circle cx="50" cy="50" r="4" fill="#FFF9F2" />
    </svg>
  );
}

export function BotanicalRose({ className = 'w-12 h-12' }: IconProps) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <path
        d="M40 72 C40 58, 40 48, 40 42"
        stroke="#653B4A"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.55"
      />
      <path
        d="M40 58 C31 56, 26 50, 24 44 C31 44, 37 49, 40 58 Z"
        fill="#D8B878"
        fillOpacity="0.35"
        stroke="#653B4A"
        strokeOpacity="0.4"
        strokeWidth="1"
      />
      <path
        d="M40 54 C49 52, 54 46, 56 40 C49 40, 43 45, 40 54 Z"
        fill="#D8B878"
        fillOpacity="0.35"
        stroke="#653B4A"
        strokeOpacity="0.4"
        strokeWidth="1"
      />
      <path
        d="M25 28 C25 16, 55 16, 55 28 C55 38, 47 44, 40 44 C33 44, 25 38, 25 28 Z"
        fill="#F6DDE5"
        stroke="#C58B86"
        strokeWidth="1.5"
      />
      <path
        d="M31 27 C31 20, 49 20, 49 27 C49 34, 44 38, 40 38 C36 38, 31 34, 31 27 Z"
        fill="#C58B86"
        fillOpacity="0.45"
        stroke="#653B4A"
        strokeOpacity="0.5"
        strokeWidth="1.2"
      />
      <path
        d="M36 27 C36 24, 44 24, 44 27 C44 30, 42 32, 40 32 C38 32, 36 30, 36 27 Z"
        fill="#653B4A"
        fillOpacity="0.6"
      />
    </svg>
  );
}

export function WaxHeartSeal({ className = 'w-12 h-12', initials }: IconProps & { initials?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <path
        d="M40 7 C46 7, 51 11, 56 10 C62 9, 68 15, 67 22 C66 28, 72 33, 72 40 C72 47, 66 52, 67 58 C68 65, 61 70, 54 69 C48 68, 45 73, 40 73 C35 73, 32 68, 26 69 C19 70, 12 65, 13 58 C14 52, 8 47, 8 40 C8 33, 14 28, 13 22 C12 15, 18 9, 24 10 C29 11, 34 7, 40 7 Z"
        fill="#653B4A"
        stroke="#D8B878"
        strokeWidth="1.5"
      />
      <circle cx="40" cy="40" r="21" fill="none" stroke="#D8B878" strokeWidth="1" strokeOpacity="0.65" />
      {initials ? (
        <text
          x="40"
          y="46"
          textAnchor="middle"
          fill="#FFF9F2"
          fontSize="16"
          fontFamily="Cormorant Garamond, Georgia, serif"
          fontStyle="italic"
          fontWeight="600"
        >
          {initials.slice(0, 3)}
        </text>
      ) : (
        <path
          d="M40 51 C40 51 28 43 28 35.5 C28 31.5 31.2 28.5 34.8 28.5 C37.2 28.5 39 29.8 40 31.6 C41 29.8 42.8 28.5 45.2 28.5 C48.8 28.5 52 31.5 52 35.5 C52 43 40 51 40 51 Z"
          fill="#F6DDE5"
          stroke="#D8B878"
          strokeWidth="1.2"
        />
      )}
    </svg>
  );
}

export function GoldenHeartCrest({ className = 'w-20 h-20' }: IconProps) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="crestGold" x1="15" y1="15" x2="105" y2="105" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F6E6BC" />
          <stop offset="50%" stopColor="#D8B878" />
          <stop offset="100%" stopColor="#A97D42" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="52" stroke="url(#crestGold)" strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx="60" cy="60" r="44" stroke="#C58B86" strokeWidth="1" strokeOpacity="0.6" />
      <path
        d="M60 88 C60 88 30 68 30 47 C30 36.5 38.5 29 48 29 C53.8 29 58 32 60 36.2 C62 32 66.2 29 72 29 C81.5 29 90 36.5 90 47 C90 68 60 88 60 88 Z"
        fill="url(#crestGold)"
        stroke="#653B4A"
        strokeWidth="1.6"
      />
      <path
        d="M60 76 C60 76 41 63 41 49 C41 42.5 46 38 52 38 C55.8 38 58.6 40 60 42.8 C61.4 40 64.2 38 68 38 C74 38 79 42.5 79 49 C79 63 60 76 60 76 Z"
        fill="#FFF9F2"
        fillOpacity="0.28"
      />
    </svg>
  );
}

export function CornerFiligree({ className = 'w-8 h-8' }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M4 44 V14 C4 8.5 8.5 4 14 4 H44" stroke="#D8B878" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M10 38 V18 C10 13.6 13.6 10 18 10 H38" stroke="#C58B86" strokeWidth="1" strokeOpacity="0.7" />
      <circle cx="10" cy="10" r="2.2" fill="#D8B878" />
    </svg>
  );
}

export function SectionCustomIcon({ section, className = 'w-5 h-5' }: { section: SectionId; className?: string }) {
  switch (section) {
    case 'home':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 10.5L12 4L20 10.5V19.5C20 20.05 19.55 20.5 19 20.5H5C4.45 20.5 4 20.05 4 19.5V10.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M12 16.5C12 16.5 9 14.3 9 12.2C9 11.1 9.85 10.3 10.8 10.3C11.4 10.3 11.8 10.6 12 11C12.2 10.6 12.6 10.3 13.2 10.3C14.15 10.3 15 11.1 15 12.2C15 14.3 12 16.5 12 16.5Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      );
    case 'messages':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 6.5C4 5.4 4.9 4.5 6 4.5H18C19.1 4.5 20 5.4 20 6.5V15.5C20 16.6 19.1 17.5 18 17.5H9L4.5 20.5V17.5H6C4.9 17.5 4 16.6 4 15.5V6.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M12 13.8C12 13.8 9.2 11.9 9.2 9.9C9.2 8.9 9.95 8.2 10.85 8.2C11.4 8.2 11.8 8.5 12 8.9C12.2 8.5 12.6 8.2 13.15 8.2C14.05 8.2 14.8 8.9 14.8 9.9C14.8 11.9 12 13.8 12 13.8Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case 'funny-corner':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M8.5 10C8.8 9.2 9.6 9.2 9.9 10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M14.1 10C14.4 9.2 15.2 9.2 15.5 10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M8.5 13.8C9.5 15.6 14.5 15.6 15.5 13.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M18 4L19 6L21 7L19 8L18 10L17 8L15 7L17 6L18 4Z" fill="currentColor" />
        </svg>
      );
    case 'jokes':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3.5L13.9 8.6L19 10.5L13.9 12.4L12 17.5L10.1 12.4L5 10.5L10.1 8.6L12 3.5Z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M18.5 15.5L19.3 17.5L21.3 18.3L19.3 19.1L18.5 21.1L17.7 19.1L15.7 18.3L17.7 17.5L18.5 15.5Z" fill="currentColor" />
          <circle cx="6.5" cy="17.5" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'video-gallery':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10.2 9.2L15.2 12L10.2 14.8V9.2Z" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'music-room':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M9 17.5V6.5L19 4.5V15.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="6.8" cy="17.8" r="2.3" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="16.8" cy="15.8" r="2.3" stroke="currentColor" strokeWidth="1.6" />
          <path d="M9 10L19 8" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'gifts':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="10" width="16" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="3" y="7" width="18" height="3.2" rx="1" stroke="currentColor" strokeWidth="1.5" />
          <path d="M12 7V20" stroke="currentColor" strokeWidth="1.5" />
          <path d="M12 7C12 4.5 9.5 3.5 8.2 4.8C7 6 9 7 12 7Z" stroke="currentColor" strokeWidth="1.4" />
          <path d="M12 7C12 4.5 14.5 3.5 15.8 4.8C17 6 15 7 12 7Z" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'secret-letters':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="6" width="17" height="12" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M4.2 7L12 13L19.8 7" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="12" cy="13.2" r="2.2" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case 'personal-notes':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M6 4.5H15L19 8.5V19.5C19 20.05 18.55 20.5 18 20.5H6C5.45 20.5 5 20.05 5 19.5V5.5C5 4.95 5.45 4.5 6 4.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M14.5 4.5V9H19" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M8.5 12.5H15.5M8.5 16H13.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'chat':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 6.5C4.5 5.4 5.4 4.5 6.5 4.5H17.5C18.6 4.5 19.5 5.4 19.5 6.5V14.5C19.5 15.6 18.6 16.5 17.5 16.5H10L5.5 19.8V16.5H6.5C5.4 16.5 4.5 15.6 4.5 14.5V6.5Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="9" cy="10.5" r="1.1" fill="currentColor" />
          <circle cx="12" cy="10.5" r="1.1" fill="currentColor" />
          <circle cx="15" cy="10.5" r="1.1" fill="currentColor" />
        </svg>
      );
    case 'final-surprise':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 20C12 20 4.5 14.8 4.5 9.5C4.5 6.8 6.6 4.8 9.2 4.8C10.7 4.8 11.6 5.5 12 6.5C12.4 5.5 13.3 4.8 14.8 4.8C17.4 4.8 19.5 6.8 19.5 9.5C19.5 14.8 12 20 12 20Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 2V3.5M4.5 4.5L5.7 5.7M19.5 4.5L18.3 5.7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
  }
}
