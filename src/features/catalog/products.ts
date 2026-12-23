import type { ImageKey } from '@/assets/images.gen';
import type { Product } from '@/types';

/**
 * Sample catalogue. Names, karats and weights describe the photographed pieces;
 * prices are sample figures (gold + making charge, plus stones where shown).
 */
export const products: Product[] = [
  // ── Bestsellers ──
  { id: 'marquise-crown-ring', name: 'Marquise crown ring', karat: '18K', tone: 'rose', grams: 3.4, price: 38900, category: 'rings', section: 'bestsellers', image: 'marquise-ring', hoverImage: 'rose-stack', size: 'ring' },
  { id: 'diamond-station-necklace', name: 'Diamond station necklace', karat: '18K', grams: 4.2, price: 46500, category: 'necklaces', section: 'bestsellers', image: 'diamond-station', hoverImage: 'model-set' },
  { id: 'oval-hoops', name: 'Oval hoop earrings', karat: '21K', grams: 5.6, price: 23500, category: 'earrings', section: 'bestsellers', image: 'oval-hoops', hoverImage: 'link-drops-portrait' },
  { id: 'solitaire-studs', name: 'Solitaire diamond studs', karat: '18K', tone: 'white', grams: 2.1, price: 54800, category: 'earrings', section: 'bestsellers', image: 'diamond-studs', hoverImage: 'diamond-evening' },
  { id: 'slider-bracelet', name: 'Slider bead bracelet', karat: '18K', tone: 'rose', grams: 3.0, price: 10980, category: 'bracelets', section: 'bestsellers', image: 'slider-bracelet', hoverImage: 'rose-stack' },
  { id: 'link-drops', name: 'Link drop earrings', karat: '21K', grams: 6.2, price: 25560, category: 'earrings', section: 'bestsellers', image: 'link-drops-portrait', hoverImage: 'link-drops' },
  { id: 'sapphire-bloom-set', name: 'Sapphire bloom set', karat: '18K', grams: 9.8, price: 96400, category: 'sets', section: 'bestsellers', image: 'sapphire-bloom', hoverImage: 'model-portrait' },
  { id: 'pearl-cluster-earrings', name: 'Pearl cluster earrings', karat: '18K', grams: 4.4, price: 19750, category: 'earrings', section: 'bestsellers', image: 'pearl-shells', hoverImage: 'pearl-cuffs' },

  // ── New arrivals ──
  { id: 'triple-row-choker', name: 'Triple-row diamond choker', karat: '18K', tone: 'white', grams: 24.0, price: 285000, category: 'necklaces', section: 'arrivals', image: 'diamond-evening' },
  { id: 'cluster-dome-ring', name: 'Cluster dome ring', karat: '18K', tone: 'white', grams: 7.2, price: 27900, category: 'rings', section: 'arrivals', image: 'cluster-rings', size: 'ring' },
  { id: 'rose-stacking-set', name: 'Rose stacking set', karat: '18K', tone: 'rose', grams: 5.5, price: 20450, category: 'rings', section: 'arrivals', image: 'rose-stack', size: 'ring' },
  { id: 'layered-chain-trio', name: 'Layered chain trio', karat: '21K', grams: 11.4, price: 47300, category: 'necklaces', section: 'arrivals', image: 'chain-trio' },
  { id: 'engraved-bangle-stack', name: 'Engraved bangle stack', karat: '21K', grams: 32.0, price: 132800, category: 'bracelets', section: 'arrivals', image: 'bangle-stack', size: 'bangle' },
  { id: 'fine-bangle-set', name: 'Fine bangle set', karat: '18K', grams: 6.8, price: 24600, category: 'bracelets', section: 'arrivals', image: 'fine-bangles', size: 'bangle' },
  { id: 'pearl-ear-cuffs', name: 'Pearl ear cuffs', karat: '18K', grams: 3.8, price: 14950, category: 'earrings', section: 'arrivals', image: 'pearl-cuffs' },
  { id: 'knot-studs', name: 'Knot studs', karat: '21K', grams: 3.2, price: 13420, category: 'earrings', section: 'arrivals', image: 'knot-studs' },

  // ── Shop the look (model-set photo) ──
  { id: 'look-cluster-drops', name: 'Cluster drop earrings', karat: '18K', grams: 5.2, price: 21800, category: 'earrings', section: 'look', image: 'model-set' },
  { id: 'look-woven-collar', name: 'Woven crystal collar', karat: '18K', grams: 28.4, price: 118000, category: 'necklaces', section: 'look', image: 'model-set' },
  { id: 'look-cocktail-ring', name: 'Cocktail cluster ring', karat: '18K', grams: 4.6, price: 19400, category: 'rings', section: 'look', image: 'model-set', size: 'ring' },
  { id: 'look-line-bracelet', name: 'Crystal line bracelet', karat: '18K', grams: 9.6, price: 41200, category: 'bracelets', section: 'look', image: 'model-set' },
];

export const productById = new Map(products.map((p) => [p.id, p]));
export const bestsellers = products.filter((p) => p.section === 'bestsellers');
export const arrivals = products.filter((p) => p.section === 'arrivals');

export const specLine = (p: Product) =>
  `${p.karat}${p.tone ? ` ${p.tone}` : ''} · ${p.grams.toFixed(1)} g`;

export interface CategoryTile {
  label: string;
  image: ImageKey;
  /** object-position for the arched crop */
  focus: string;
}

export const categoryTiles: CategoryTile[] = [
  { label: 'Rings', image: 'marquise-ring', focus: '50% 50%' },
  { label: 'Necklaces', image: 'diamond-station', focus: '42% 50%' },
  { label: 'Earrings', image: 'link-drops-portrait', focus: '55% 45%' },
  { label: 'Bracelets', image: 'slider-bracelet', focus: '52% 50%' },
];

export const categoryChips = ['Chains', 'Sets', 'Pendants', 'Anklets', 'Bangles', 'Charms', 'Diamonds', 'Piercings'];
