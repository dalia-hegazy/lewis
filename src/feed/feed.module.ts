import { Module } from '@nestjs/common';
import { FEED_CONFIG, loadFeedConfig, type FeedConfig } from './feed.config.js';
import { FeedService } from './feed.service.js';
import {
  GOLD_PRICE_PROVIDER,
  type GoldPriceProvider,
} from './gold-price.provider.js';
import { MockGoldProvider } from './providers/mock-gold.provider.js';
import { PaidGoldProvider } from './providers/paid-gold.provider.js';
import { RatesController } from './rates.controller.js';
import { RatesService } from './rates.service.js';

function createProvider(cfg: FeedConfig): GoldPriceProvider {
  switch (cfg.provider) {
    case 'mock':
      return new MockGoldProvider(cfg);
    case 'paid':
      return new PaidGoldProvider(cfg);
    default:
      throw new Error(`Unknown GOLD_FEED_PROVIDER "${cfg.provider}"`);
  }
}

@Module({
  controllers: [RatesController],
  providers: [
    { provide: FEED_CONFIG, useFactory: () => loadFeedConfig() },
    {
      provide: GOLD_PRICE_PROVIDER,
      inject: [FEED_CONFIG],
      useFactory: createProvider,
    },
    FeedService,
    RatesService,
  ],
  exports: [RatesService, FeedService, FEED_CONFIG],
})
export class FeedModule {}
