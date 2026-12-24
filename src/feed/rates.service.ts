import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../platform/clock.service.js';
import { isFresh, type RateInput } from '../pricing/price-engine.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FEED_CONFIG, type FeedConfig } from './feed.config.js';

export type RateStatus = 'fresh' | 'stale' | 'unsupported' | 'unavailable';

export interface RateView {
  karat: number;
  status: RateStatus;
  rateId?: string;
  egpPerGram?: string;
  observedAt?: string;
  expiresAt?: string;
  basis?: string;
}

export interface Snapshot {
  at: Date;
  rates: Map<number, RateInput & { basis: string }>;
}

@Injectable()
export class RatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    @Inject(FEED_CONFIG) readonly cfg: FeedConfig,
  ) {}

  async snapshot(): Promise<Snapshot> {
    const rows = await this.prisma.$queryRaw<
      {
        id: string;
        karat: number;
        egp_per_g: string;
        observed_at: Date;
        expires_at: Date;
        basis: string;
      }[]
    >`
      SELECT DISTINCT ON (g.karat) g.id, g.karat, g.egp_per_g::text, g.observed_at, g.expires_at, b.basis
      FROM gold_rate g JOIN quote_batch b ON b.id = g.batch_id
      WHERE g.karat = ANY(${this.cfg.boardKarats}::smallint[])
      ORDER BY g.karat, g.observed_at DESC, g.id`;
    const rates = new Map<number, RateInput & { basis: string }>();
    for (const r of rows) {
      rates.set(r.karat, {
        rateId: r.id,
        karat: r.karat,
        egpPerGram: r.egp_per_g,
        observedAt: r.observed_at,
        expiresAt: r.expires_at,
        basis: r.basis,
      });
    }
    return { at: this.clock.now(), rates };
  }

  view(s: Snapshot, karat: number): RateView {
    if (!this.cfg.boardKarats.includes(karat))
      return { karat, status: 'unsupported' };
    const r = s.rates.get(karat);
    if (!r) return { karat, status: 'unavailable' };
    const fresh = isFresh(r, s.at);
    if (!fresh && !this.cfg.showStale) return { karat, status: 'stale' };
    return {
      karat,
      status: fresh ? 'fresh' : 'stale',
      rateId: r.rateId,
      egpPerGram: r.egpPerGram,
      observedAt: r.observedAt.toISOString(),
      expiresAt: r.expiresAt.toISOString(),
      basis: r.basis,
    };
  }

  async coin() {
    const now = this.clock.now();
    const c = await this.prisma.coinRate.findFirst({
      orderBy: [{ observedAt: 'desc' }, { id: 'asc' }],
    });
    if (!c || c.expiresAt.getTime() <= now.getTime()) return undefined; // suppress expired coin data
    return {
      valueMinor: Number(c.valueMinor),
      unit: c.unit,
      source: c.source,
      observedAt: c.observedAt.toISOString(),
      expiresAt: c.expiresAt.toISOString(),
    };
  }
}
