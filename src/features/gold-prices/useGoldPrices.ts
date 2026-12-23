import { useQuery } from '@tanstack/react-query';
import { fetchGoldPrices, GOLD_REFRESH_MS, sampleQuotes } from '@/services/goldPrices';
import type { GoldPriceSnapshot, GoldQuote } from '@/types';

const initial: GoldPriceSnapshot = { quotes: sampleQuotes, updatedAt: 0, isSample: true };

export function useGoldPrices<T = GoldPriceSnapshot>(select?: (s: GoldPriceSnapshot) => T) {
  return useQuery({
    queryKey: ['gold-prices'],
    queryFn: ({ signal }) => fetchGoldPrices(signal),
    refetchInterval: GOLD_REFRESH_MS,
    refetchIntervalInBackground: false,
    staleTime: GOLD_REFRESH_MS - 1000,
    placeholderData: initial,
    ...(select ? { select } : {}),
  });
}

/** Price per gram for a karat — used by the calculator. */
export const usePricePerGram = (id: GoldQuote['id']) =>
  useGoldPrices((s) => s.quotes.find((q) => q.id === id)?.price ?? 0).data ?? 0;
