import type { FeedConfig } from '../feed.config.js';
import { formatRateMicro, parseRateMicro } from '../../pricing/price-engine.js';
import type {
  GoldPriceProvider,
  ProviderSnapshot,
} from '../gold-price.provider.js';

export class MockGoldProvider implements GoldPriceProvider {
  readonly name = 'mock';
  constructor(private readonly cfg: FeedConfig) {}

  async fetch(): Promise<ProviderSnapshot> {
    const slot = Math.max(60_000, this.cfg.intervalMs);
    const observedAt = new Date(Math.floor(Date.now() / slot) * slot);
    const drift = this.cfg.mock.driftBps;
    const factorBps =
      drift > 0 ? 10_000 + Math.round((Math.random() * 2 - 1) * drift) : 10_000;
    const observations = Object.entries(this.cfg.mock.rates).map(([k, v]) => ({
      karat: Number(k),
      egpPerGram: formatRateMicro(
        (parseRateMicro(v) * BigInt(factorBps)) / 10_000n,
      ),
      observedAt,
    }));
    const coin = this.cfg.mock.coinMinor
      ? {
          valueMinor: (this.cfg.mock.coinMinor * BigInt(factorBps)) / 10_000n,
          unit: '8 g 21K coin',
          observedAt,
        }
      : undefined;
    return { basis: 'development mock (not market data)', observations, coin };
  }
}
