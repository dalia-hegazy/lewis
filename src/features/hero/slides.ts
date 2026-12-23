import type { ImageKey } from '@/assets/images.gen';

export interface HeroSlide {
  image: ImageKey;
  /** Gold word that completes "Our ___" */
  word: string;
  title: string;
  alt: string;
  /** object-position, desktop / mobile */
  focus: [string, string];
}

export const heroSlides: HeroSlide[] = [
  { image: 'diamond-evening', word: 'Touch.', title: 'Diamond Evening', alt: 'Woman wearing a triple-row diamond choker, drop earrings and a diamond ring', focus: ['50% 30%', '62% 40%'] },
  { image: 'pearl-shells', word: 'Craft.', title: 'Pearl & Gold', alt: 'Pearl cluster earrings resting in gilded scallop shells', focus: ['50% 50%', '55% 50%'] },
  { image: 'sapphire-bloom', word: 'Shine.', title: 'Sapphire Bloom', alt: 'Sapphire and diamond flower earrings with matching pendant', focus: ['50% 46%', '50% 50%'] },
];

/** Time a slide is shown, and the crossfade length (mirrors the reference timings). */
export const HERO_DWELL_MS = 5500;
export const HERO_FADE_MS = 1400;
