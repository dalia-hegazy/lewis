import { at } from '@/utils/math';

/** Ring sizes: US 3–11 in half sizes. Inner diameter (mm) = 11.63 + 0.8128 × US; EU = round(circumference). */
export interface RingSize { us: number; diameter: number; circumference: number; eu: number }

export const ringSizes: RingSize[] = Array.from({ length: 17 }, (_, i) => {
  const us = 3 + i * 0.5;
  const diameter = 11.63 + 0.8128 * us;
  const circumference = Math.PI * diameter;
  return { us, diameter, circumference, eu: Math.round(circumference) };
});

export const nearestRing = (diameter: number): RingSize =>
  ringSizes.reduce((best, r) => (Math.abs(r.diameter - diameter) < Math.abs(best.diameter - diameter) ? r : best), at(ringSizes, 0));

export const bangleSizes = [
  { size: '2.2', inner: '54 mm', fits: 'up to 172 mm', max: 172 },
  { size: '2.4', inner: '57 mm', fits: '173 – 181 mm', max: 181 },
  { size: '2.6', inner: '60 mm', fits: '182 – 191 mm', max: 191 },
  { size: '2.8', inner: '63.5 mm', fits: '192 – 202 mm', max: 202 },
  { size: '2.10', inner: '67 mm', fits: '203 mm and over', max: Infinity },
] as const;

export const bangleFor = (handMm: number) => bangleSizes.find((b) => handMm <= b.max) ?? bangleSizes[4];

/** ISO/IEC 7810 ID-1 bank card. */
export const CARD_MM = { long: 85.6, short: 53.98 } as const;

export const RING_RANGE = { min: 14, max: 23, step: 0.1, initial: 17.3 } as const;
export const STRING_RANGE = { min: 40, max: 75 } as const;
export const HAND_RANGE = { min: 150, max: 240 } as const;
