export const GOLD_PRICE_PROVIDER = Symbol('GOLD_PRICE_PROVIDER');

export interface GoldObservation {
  karat: number;
  egpPerGram: string;
  observedAt: Date;
}

export interface CoinObservation {
  valueMinor: bigint;
  unit: string;
  observedAt: Date;
}

export interface ProviderSnapshot {
  basis: string;
  observations: GoldObservation[];
  coin?: CoinObservation;
}

export class ProviderAuthError extends Error {
  override name = 'ProviderAuthError';
}
export class ProviderRateLimitError extends Error {
  override name = 'ProviderRateLimitError';
  constructor(public readonly retryAfterMs: number) {
    super('Provider rate limit');
  }
}

export interface GoldPriceProvider {
  readonly name: string;
  fetch(signal: AbortSignal): Promise<ProviderSnapshot>;
}
