import type { GoldPriceSnapshot, GoldQuote } from '@/types';

/**
 * Gold price source.
 * - If VITE_GOLD_API_URL is set, it must return JSON matching `snapshotSchema`.
 * - Otherwise a deterministic sample feed is used (clearly labelled "sample prices" in the UI).
 */
/** Built on demand so zod is only downloaded when a real price API is configured. */
async function loadSchema() {
  const { z } = await import('zod');
  const quote = z.object({
    id: z.enum(['24K', '21K', '18K', '14K', 'pound']),
    label: z.string(),
    purity: z.string(),
    unit: z.enum(['gram', 'coin']),
    price: z.number().positive(),
    change: z.number(),
    featured: z.boolean().optional(),
  });
  return z.object({ quotes: z.array(quote).min(1), updatedAt: z.number() });
}

const BASE: GoldQuote[] = [
  { id: '24K', label: '24K', purity: '999 · pure gold', unit: 'gram', price: 4570, change: 25 },
  { id: '21K', label: '21K', purity: '875 · Egyptian standard', unit: 'gram', price: 4000, change: 20, featured: true },
  { id: '18K', label: '18K', purity: '750 · diamond settings', unit: 'gram', price: 3430, change: 15 },
  { id: '14K', label: '14K', purity: '585 · everyday wear', unit: 'gram', price: 2665, change: -5 },
  { id: 'pound', label: 'Pound', purity: '21K · 8 g coin', unit: 'coin', price: 32000, change: 160 },
];
/** How a 24K move propagates to each quote (by fineness; coin = 8 g × 21K). */
const FACTOR: Record<GoldQuote['id'], number> = { '24K': 1, '21K': 0.875, '18K': 0.75, '14K': 0.585, pound: 7 };

let sample: GoldQuote[] = BASE;
let firstSample = true;

function nextSample(): GoldPriceSnapshot {
  if (firstSample) {
    firstSample = false;
  } else {
    let move = Math.round(Math.random() * 24 - 11);
    if (move === 0) move = 3;
    sample = sample.map((q) => {
      const change = Math.round(move * FACTOR[q.id]);
      return { ...q, price: q.price + change, change };
    });
  }
  return { quotes: sample, updatedAt: Date.now(), isSample: true };
}

export async function fetchGoldPrices(signal?: AbortSignal): Promise<GoldPriceSnapshot> {
  const url = import.meta.env.VITE_GOLD_API_URL;
  if (!url) return nextSample();
  const res = await fetch(url, signal ? { signal } : undefined);
  if (!res.ok) throw new Error(`Gold price request failed (${res.status})`);
  const parsed = (await loadSchema()).parse(await res.json());
  return { ...parsed, quotes: parsed.quotes.map((q) => ({ ...q, featured: q.featured ?? false })), isSample: false };
}

export const GOLD_REFRESH_MS = 60_000;
export const sampleQuotes = BASE;
