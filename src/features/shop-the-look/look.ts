import { productById } from '@/features/catalog/products';
import type { Product } from '@/types';

/** Hotspot coordinates as fractions of the source photo (model-set, 409×280). */
export const LOOK_IMAGE = { key: 'model-set', width: 409, height: 280 } as const;
/** object-position of the photo: desktop / mobile. */
export const LOOK_FOCUS = { desktop: [0.5, 0.3], mobile: [0.25, 0.3] } as const;

export const lookSpots: { product: Product; x: number; y: number }[] = [
  { id: 'look-cluster-drops', x: 0.27, y: 0.38 },
  { id: 'look-woven-collar', x: 0.38, y: 0.64 },
  { id: 'look-cocktail-ring', x: 0.215, y: 0.49 },
  { id: 'look-line-bracelet', x: 0.255, y: 0.8 },
].map((s) => {
  const product = productById.get(s.id);
  if (!product) throw new Error(`Shop-the-look product missing: ${s.id}`);
  return { product, x: s.x, y: s.y };
});

export const LOOK_CYCLE_MS = 3400;
export const LOOK_HOLD_MS = 8000;
