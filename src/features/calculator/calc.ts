import type { Karat, Product } from '@/types';

export const BUDGET_MIN = 5000;
export const BUDGET_MAX = 200000;
export const QUICK_BUDGETS = [10000, 25000, 50000, 100000] as const;
/** Grams at which the progress bar is full. */
export const BAR_FULL_GRAMS = 50;

export const CALC_KARATS: { karat: Extract<Karat, '24K' | '21K' | '18K'>; note: string }[] = [
  { karat: '24K', note: 'Pure' },
  { karat: '21K', note: 'Most bought' },
  { karat: '18K', note: 'Diamonds' },
];

export const gramsFor = (budget: number, pricePerGram: number) => (pricePerGram > 0 ? Math.max(0, budget) / pricePerGram : 0);

/** Heaviest pieces (max 3) of that karat that fit in the gram budget. 24K buyers are shown any karat. */
export function piecesInRange(items: Product[], karat: Karat, grams: number, limit = 3) {
  return items
    .filter((p) => (p.karat === karat || karat === '24K') && p.grams <= grams)
    .sort((a, b) => b.grams - a.grams)
    .slice(0, limit);
}
