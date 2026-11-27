import type { ThemeId } from '../types/gift';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  subtitle: string;
  fontLabel: string;
  motifLabel: string;
  swatches: [string, string, string, string];
  isDark: boolean;
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'classic-blush',
    name: 'Classic Keepsake',
    subtitle: 'Blush silk, cream parchment, rose gold, and deep burgundy.',
    fontLabel: 'Cormorant Garamond · Plus Jakarta Sans',
    motifLabel: 'European Floral Filigree',
    swatches: ['#FFF9F2', '#F6DDE5', '#D8B878', '#653B4A'],
    isDark: false,
  },
  {
    id: 'celestial-dreams',
    name: 'Celestial Dreams',
    subtitle: 'Midnight indigo sky, moonlight cream, astral lavender, and starlight gold.',
    fontLabel: 'Cinzel · DM Sans',
    motifLabel: 'Starlight & Crescent Constellations',
    swatches: ['#10142A', '#1B2142', '#E5C474', '#B5BCE8'],
    isDark: true,
  },
  {
    id: 'enchanted-forest',
    name: 'Enchanted Forest',
    subtitle: 'Woodland ivory, soft moss mist, fern emerald, and antique brass.',
    fontLabel: 'Fraunces · Manrope',
    motifLabel: 'Botanical Ferns & Woodland Leaves',
    swatches: ['#F6F5EE', '#DCE6DA', '#C8A25A', '#244A37'],
    isDark: false,
  },
  {
    id: 'art-deco-romance',
    name: 'Art Deco Romance',
    subtitle: 'Champagne pearl, velvet crimson, obsidian ink, and brushed brass.',
    fontLabel: 'Bodoni Moda · Plus Jakarta Sans',
    motifLabel: 'Geometric Sunburst & Stepped Brass',
    swatches: ['#FAF3E8', '#EAD2D6', '#D5AF5B', '#6E1E32'],
    isDark: false,
  },
];

export function getThemeDefinition(id: ThemeId): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
