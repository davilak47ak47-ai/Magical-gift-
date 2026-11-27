import type { StickerPlacement } from '../types/gift';

export type StickerCategory =
  | 'romantic'
  | 'hearts'
  | 'flowers'
  | 'birthday'
  | 'celebration'
  | 'funny'
  | 'animated';

export interface MojaStickerDefinition {
  id: string;
  label: string;
  category: StickerCategory;
  motion?: 'float' | 'pulse' | 'wiggle' | 'sparkle' | 'none';
  accent: string;
  svgMarkup: string; // clean safe SVG markup string rendered via controlled helper
}

export const STICKER_CATEGORIES: Array<{ id: StickerCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Stickers' },
  { id: 'romantic', label: 'Romantic' },
  { id: 'hearts', label: 'Hearts' },
  { id: 'flowers', label: 'Roses & Flowers' },
  { id: 'birthday', label: 'Birthday' },
  { id: 'celebration', label: 'Celebration' },
  { id: 'funny', label: 'Funny' },
  { id: 'animated', label: 'Cute Animated' },
];

export const MOJA_STICKER_CATALOG: MojaStickerDefinition[] = [
  {
    id: 'stk-velvet-heart',
    label: 'Velvet Heart',
    category: 'hearts',
    motion: 'pulse',
    accent: '#C94A6A',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><defs><linearGradient id="vh" x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse"><stop stop-color="#FF7A9E"/><stop offset="1" stop-color="#9E2246"/></linearGradient></defs><path d="M32 54C32 54 9 39.5 9 23.2C9 15.6 15.1 10 22.3 10C26.8 10 30.6 12.2 32 15.6C33.4 12.2 37.2 10 41.7 10C48.9 10 55 15.6 55 23.2C55 39.5 32 54 32 54Z" fill="url(#vh)" stroke="#F6D78F" stroke-width="2.5"/><path d="M18 19C19.5 16.2 22 15 24 15" stroke="#FFF6F8" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'stk-double-hearts',
    label: 'Twin Hearts',
    category: 'hearts',
    motion: 'float',
    accent: '#D95D82',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><path d="M25 46C25 46 8 34.5 8 22.5C8 16.7 12.5 12 18 12C21.4 12 24.3 13.8 25.5 16.4C26.7 13.8 29.6 12 33 12C38.5 12 43 16.7 43 22.5C43 34.5 25 46 25 46Z" fill="#E65D83" stroke="#FFF4F7" stroke-width="2"/><path d="M41 53C41 53 28 44.5 28 35.5C28 31.3 31.3 28 35.4 28C37.9 28 40 29.3 41 31.2C42 29.3 44.1 28 46.6 28C50.7 28 54 31.3 54 35.5C54 44.5 41 53 41 53Z" fill="#F2B84B" stroke="#FFF4F7" stroke-width="2"/></svg>`,
  },
  {
    id: 'stk-crimson-rose',
    label: 'Crimson Rose',
    category: 'flowers',
    motion: 'float',
    accent: '#B83355',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><path d="M32 34V58" stroke="#3B7A57" stroke-width="3.5" stroke-linecap="round"/><path d="M32 45C24 44 19 39 19 39C19 39 24 35 32 38" fill="#52946C"/><path d="M32 49C40 48 45 43 45 43C45 43 40 39 32 42" fill="#3B7A57"/><circle cx="32" cy="24" r="14" fill="#B83254"/><path d="M23 21C23 15 41 15 41 21C41 27 36 32 32 32C28 32 23 27 23 21Z" fill="#E35478"/><path d="M27 21C27 18 37 18 37 21C37 24.5 34.5 27 32 27C29.5 27 27 24.5 27 21Z" fill="#FF8AA8"/><path d="M30 21C30 19.8 34 19.8 34 21C34 22.5 33 23.5 32 23.5C31 23.5 30 22.5 30 21Z" fill="#FFD4E0"/></svg>`,
  },
  {
    id: 'stk-blossom-bouquet',
    label: 'Blossom Trio',
    category: 'flowers',
    motion: 'sparkle',
    accent: '#E883A2',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><circle cx="22" cy="24" r="7" fill="#F9B4C7"/><circle cx="42" cy="24" r="7" fill="#F6C8D6"/><circle cx="32" cy="18" r="8" fill="#E96D93"/><circle cx="32" cy="34" r="7" fill="#F6D78F"/><path d="M20 34L32 54L44 34Z" fill="#EBD8C0" stroke="#C59D6D" stroke-width="2"/><path d="M26 39H38" stroke="#C94A6A" stroke-width="3" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'stk-wax-seal',
    label: 'Love Wax Seal',
    category: 'romantic',
    motion: 'pulse',
    accent: '#9E2A4A',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><path d="M32 7L39 10L46 9L50 15L56 19L55 26L58 32L54 39L55 46L49 50L45 56L38 55L32 58L25 54L18 55L14 49L8 45L9 38L6 32L10 25L9 18L15 14L19 8L26 9L32 7Z" fill="#A62B4C" stroke="#EBC979" stroke-width="2"/><circle cx="32" cy="32" r="15" stroke="#F4D895" stroke-width="2"/><path d="M32 40C32 40 23 34 23 28.5C23 25.5 25.4 23.5 28 23.5C29.8 23.5 31.3 24.5 32 25.9C32.7 24.5 34.2 23.5 36 23.5C38.6 23.5 41 25.5 41 28.5C41 34 32 40 32 40Z" fill="#FCE9EE"/></svg>`,
  },
  {
    id: 'stk-love-letter',
    label: 'Sealed Envelope',
    category: 'romantic',
    motion: 'float',
    accent: '#C97B8F',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><rect x="8" y="16" width="48" height="32" rx="5" fill="#FFF7EE" stroke="#D8AE64" stroke-width="2.5"/><path d="M10 18L32 35L54 18" stroke="#D8AE64" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="34" r="6" fill="#C94A6A"/><path d="M32 37.5C32 37.5 28 34.8 28 32.5C28 31.2 29 30.3 30.2 30.3C31 30.3 31.7 30.8 32 31.4C32.3 30.8 33 30.3 33.8 30.3C35 30.3 36 31.2 36 32.5C36 34.8 32 37.5 32 37.5Z" fill="#FFF6F8"/></svg>`,
  },
  {
    id: 'stk-crown-gold',
    label: 'Royal Crown',
    category: 'romantic',
    motion: 'sparkle',
    accent: '#D4A843',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><path d="M10 46L14 20L26 31L32 14L38 31L50 20L54 46H10Z" fill="#F2C864" stroke="#A67C21" stroke-width="2.5" stroke-linejoin="round"/><rect x="10" y="46" width="44" height="6" rx="3" fill="#D4A438" stroke="#A67C21" stroke-width="2"/><circle cx="32" cy="12" r="3.5" fill="#E15A7C"/><circle cx="14" cy="18" r="3" fill="#FFF3D1"/><circle cx="50" cy="18" r="3" fill="#FFF3D1"/></svg>`,
  },
  {
    id: 'stk-birthday-cake',
    label: 'Birthday Cake',
    category: 'birthday',
    motion: 'wiggle',
    accent: '#E86F92',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><rect x="12" y="34" width="40" height="18" rx="4" fill="#F7C2D1" stroke="#B84B6E" stroke-width="2.5"/><rect x="18" y="24" width="28" height="11" rx="3" fill="#FFF2E2" stroke="#D8AE64" stroke-width="2"/><path d="M12 38C17 42 22 42 27 38C32 42 37 42 42 38C47 42 52 42 52 38" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/><rect x="30" y="13" width="4" height="11" rx="1.5" fill="#F2C14E"/><path d="M32 6C35 9.5 34.5 13 32 13C29.5 13 29 9.5 32 6Z" fill="#FF7A2F"/></svg>`,
  },
  {
    id: 'stk-party-popper',
    label: 'Confetti Popper',
    category: 'birthday',
    motion: 'pulse',
    accent: '#D97B29',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><path d="M12 52L22 22L42 42L12 52Z" fill="#F2B84B" stroke="#9A5C18" stroke-width="2.5" stroke-linejoin="round"/><path d="M18 35L29 46" stroke="#C94A6A" stroke-width="3"/><circle cx="38" cy="16" r="3.5" fill="#E65D83"/><circle cx="49" cy="24" r="3" fill="#5DBB94"/><circle cx="48" cy="12" r="2.5" fill="#6395E8"/><path d="M31 20C34 15 38 14 42 15" stroke="#F2B84B" stroke-width="2.5" stroke-linecap="round"/><path d="M40 31C46 28 51 29 54 33" stroke="#E65D83" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'stk-balloons',
    label: 'Floating Balloons',
    category: 'celebration',
    motion: 'float',
    accent: '#E05780',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><ellipse cx="24" cy="23" rx="11" ry="14" fill="#EB648B" stroke="#FFF4F7" stroke-width="2"/><ellipse cx="41" cy="26" rx="10" ry="13" fill="#F2C864" stroke="#FFF4F7" stroke-width="2"/><path d="M24 37C24 44 28 49 26 56" stroke="#9D7D6E" stroke-width="2" stroke-linecap="round"/><path d="M41 39C41 46 37 51 39 57" stroke="#9D7D6E" stroke-width="2" stroke-linecap="round"/><ellipse cx="20" cy="18" rx="2.5" ry="4" fill="#FFDCE6"/></svg>`,
  },
  {
    id: 'stk-champagne-toast',
    label: 'Golden Cheers',
    category: 'celebration',
    motion: 'wiggle',
    accent: '#D4A843',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><path d="M18 14L28 32L21 50M16 50H26" stroke="#D4A438" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M46 14L36 32L43 50M38 50H48" stroke="#D4A438" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 20H26L24 30H20L19 20Z" fill="#FCE29C"/><path d="M38 20H45L44 30H40L38 20Z" fill="#FCE29C"/><path d="M32 6V12M26 9L28 13M38 9L36 13" stroke="#F2B84B" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'stk-gift-box',
    label: 'Golden Ribbon Box',
    category: 'celebration',
    motion: 'pulse',
    accent: '#9E2B4D',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><rect x="14" y="26" width="36" height="26" rx="4" fill="#8C2C4A" stroke="#F2CA6B" stroke-width="2.5"/><rect x="11" y="19" width="42" height="9" rx="3" fill="#A83A5D" stroke="#F2CA6B" stroke-width="2.5"/><rect x="29" y="19" width="6" height="33" fill="#F2CA6B"/><path d="M32 19C26 19 21 15 22 11C23 8 28 9 32 15C36 9 41 8 42 11C43 15 38 19 32 19Z" fill="#FFE7A8" stroke="#C59328" stroke-width="2"/></svg>`,
  },
  {
    id: 'stk-laugh-tears',
    label: 'Joyful Laugh',
    category: 'funny',
    motion: 'wiggle',
    accent: '#E6A119',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="22" fill="#FFD85C" stroke="#C98A12" stroke-width="2.5"/><path d="M19 24L25 27L19 30" stroke="#5A3912" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M45 24L39 27L45 30" stroke="#5A3912" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 35C23 44 41 44 43 35H21Z" fill="#A6324B" stroke="#5A3912" stroke-width="2.2" stroke-linejoin="round"/><path d="M13 29C9 32 10 37 14 37C17 37 17 32 13 29Z" fill="#6EC6F5"/><path d="M51 29C55 32 54 37 50 37C47 37 47 32 51 29Z" fill="#6EC6F5"/></svg>`,
  },
  {
    id: 'stk-wink-star',
    label: 'Cheeky Wink',
    category: 'funny',
    motion: 'wiggle',
    accent: '#E6A119',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="22" fill="#FFE073" stroke="#C98A12" stroke-width="2.5"/><circle cx="24" cy="27" r="3" fill="#4A2E14"/><path d="M36 27C38.5 24.5 42.5 24.5 45 27" stroke="#4A2E14" stroke-width="3" stroke-linecap="round"/><path d="M22 37C26 42 38 42 42 37" stroke="#4A2E14" stroke-width="3" stroke-linecap="round"/><path d="M35 39C35 44 41 44 41 39" fill="#E85A79"/></svg>`,
  },
  {
    id: 'stk-sunglasses-cool',
    label: 'Cool Legend',
    category: 'funny',
    motion: 'pulse',
    accent: '#3B4254',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="22" fill="#FFD966" stroke="#B87E14" stroke-width="2.5"/><rect x="13" y="21" width="17" height="11" rx="3" fill="#232733"/><rect x="34" y="21" width="17" height="11" rx="3" fill="#232733"/><path d="M30 25H34M10 24H13M51 24H54" stroke="#232733" stroke-width="3" stroke-linecap="round"/><path d="M23 39C28 43 37 43 42 38" stroke="#543612" stroke-width="3" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'stk-butterfly-glow',
    label: 'Magic Butterfly',
    category: 'animated',
    motion: 'float',
    accent: '#9A6BE0',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><path d="M31 32C22 14 8 15 11 29C13 36 23 36 31 32Z" fill="#C49BFF" stroke="#F6D78F" stroke-width="2"/><path d="M33 32C42 14 56 15 53 29C51 36 41 36 33 32Z" fill="#C49BFF" stroke="#F6D78F" stroke-width="2"/><path d="M31 34C22 36 14 44 19 51C24 56 31 46 31 34Z" fill="#E688B0" stroke="#F6D78F" stroke-width="2"/><path d="M33 34C42 36 50 44 45 51C40 56 33 46 33 34Z" fill="#E688B0" stroke="#F6D78F" stroke-width="2"/><rect x="30.5" y="22" width="3" height="22" rx="1.5" fill="#4D3068"/></svg>`,
  },
  {
    id: 'stk-starlight-sparkles',
    label: 'Starlight Magic',
    category: 'animated',
    motion: 'sparkle',
    accent: '#E8B84B',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><path d="M32 8L36.5 25.5L54 30L36.5 34.5L32 52L27.5 34.5L10 30L27.5 25.5L32 8Z" fill="#F8D46B" stroke="#C9921F" stroke-width="2" stroke-linejoin="round"/><path d="M50 10L51.8 15.2L57 17L51.8 18.8L50 24L48.2 18.8L43 17L48.2 15.2L50 10Z" fill="#FFE99E"/><path d="M15 44L16.5 48.5L21 50L16.5 51.5L15 56L13.5 51.5L9 50L13.5 48.5L15 44Z" fill="#FFE99E"/></svg>`,
  },
  {
    id: 'stk-shooting-comet',
    label: 'Dream Star',
    category: 'animated',
    motion: 'float',
    accent: '#F0AE3A',
    svgMarkup: `<svg viewBox="0 0 64 64" fill="none"><path d="M12 46C22 39 30 33 38 25" stroke="#F4CE6A" stroke-width="4" stroke-linecap="round"/><path d="M18 51C25 46 32 41 38 34" stroke="#E889AE" stroke-width="3" stroke-linecap="round"/><path d="M43 12L46.2 19.8L54.5 20.5L48.2 25.9L50.1 34L43 29.7L35.9 34L37.8 25.9L31.5 20.5L39.8 19.8L43 12Z" fill="#FFE07D" stroke="#C98A1B" stroke-width="2" stroke-linejoin="round"/></svg>`,
  },
];

export function getStickerById(id: string): MojaStickerDefinition | undefined {
  return MOJA_STICKER_CATALOG.find((s) => s.id === id);
}

export function createStickerPlacement(
  stickerId: string,
  existingCount = 0,
): StickerPlacement {
  const offsets = [
    { x: 14, y: 18 },
    { x: 84, y: 18 },
    { x: 84, y: 78 },
    { x: 14, y: 78 },
    { x: 50, y: 14 },
  ];
  const slot = offsets[existingCount % offsets.length];
  return {
    id: `stkp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    stickerId,
    x: slot.x,
    y: slot.y,
    scale: 1,
    rotation: existingCount % 2 === 0 ? -8 : 8,
    zIndex: 10 + existingCount,
  };
}
