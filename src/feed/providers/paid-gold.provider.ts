import type { FeedConfig } from '../feed.config.js';
import {
  ProviderAuthError,
  ProviderRateLimitError,
  type GoldPriceProvider,
  type ProviderSnapshot,
} from '../gold-price.provider.js';

export class PaidGoldProvider implements GoldPriceProvider {
  readonly name = 'paid';
  private static readonly MAX_BYTES = 256 * 1024;

  constructor(private readonly cfg: FeedConfig) {
    if (!cfg.http.url.startsWith('https://') || !cfg.http.apiKey) {
      throw new Error(
        'GOLD_FEED_URL (https) and GOLD_FEED_API_KEY are required for GOLD_FEED_PROVIDER=paid',
      );
    }
  }

  async fetch(signal: AbortSignal): Promise<ProviderSnapshot> {
    const res = await fetch(this.cfg.http.url, {
      signal,
      redirect: 'error',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${this.cfg.http.apiKey}`,
      },
    });
    if (res.status === 401 || res.status === 403)
      throw new ProviderAuthError(
        `Provider refused credentials (${res.status})`,
      );
    if (res.status === 429) {
      const ra = Number(res.headers.get('retry-after') ?? '60');
      throw new ProviderRateLimitError(
        Number.isFinite(ra) ? ra * 1000 : 60_000,
      );
    }
    if (!res.ok) throw new Error(`Provider HTTP ${res.status}`);
    const text = await res.text();
    if (text.length > PaidGoldProvider.MAX_BYTES)
      throw new Error('Provider response too large');
    return this.map(JSON.parse(text) as unknown);
  }

  private map(_payload: unknown): ProviderSnapshot {
    throw new Error(
      'PaidGoldProvider.map() not implemented: waiting for the vendor contract and sample payload',
    );
  }
}
