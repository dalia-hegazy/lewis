import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { canonicalJson } from '../platform/canonical-json.js';
import { Clock } from '../platform/clock.service.js';
import { JobRunner } from '../platform/jobs/job-runner.service.js';
import { sha256hex } from '../platform/platform.config.js';
import { formatRateMicro, parseRateMicro } from '../pricing/price-engine.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FEED_CONFIG, type FeedConfig } from './feed.config.js';
import {
  GOLD_PRICE_PROVIDER,
  ProviderAuthError,
  ProviderRateLimitError,
  type GoldObservation,
  type GoldPriceProvider,
} from './gold-price.provider.js';

export interface PullResult {
  outcome: 'stored' | 'duplicate' | 'rejected' | 'failed' | 'backoff';
  accepted: number[];
  rejected: { karat: number; reason: string }[];
}

@Injectable()
export class FeedService implements OnModuleInit {
  private readonly logger = new Logger('GoldFeed');
  private pausedUntil = 0;
  private consecutiveFailures = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly jobs: JobRunner,
    @Inject(FEED_CONFIG) private readonly cfg: FeedConfig,
    @Inject(GOLD_PRICE_PROVIDER) private readonly provider: GoldPriceProvider,
  ) {}

  onModuleInit() {
    this.jobs.every({
      name: 'gold-feed',
      everyMs: this.cfg.intervalMs,
      run: () => this.pull().then(() => undefined),
    });
  }

  async pull(): Promise<PullResult> {
    const empty = { accepted: [], rejected: [] };
    if (Date.now() < this.pausedUntil) return { outcome: 'backoff', ...empty };

    let snap;
    try {
      snap = await this.provider.fetch(
        AbortSignal.timeout(this.cfg.fetchTimeoutMs),
      );
      this.consecutiveFailures = 0;
    } catch (e) {
      this.consecutiveFailures++;
      if (e instanceof ProviderAuthError) {
        this.logger.error(
          `ALERT: gold provider rejected credentials. Feed paused 15 min. ${e.message}`,
        );
        this.pausedUntil = Date.now() + 15 * 60_000;
      } else if (e instanceof ProviderRateLimitError) {
        this.pausedUntil = Date.now() + e.retryAfterMs;
      } else if (this.consecutiveFailures >= 3) {
        this.pausedUntil =
          Date.now() +
          Math.min(30 * 60_000, this.cfg.intervalMs * this.consecutiveFailures);
        this.logger.error(
          `ALERT: gold feed failed ${this.consecutiveFailures} times in a row: ${String(e)}`,
        );
      } else {
        this.logger.warn(`Gold feed fetch failed: ${String(e)}`);
      }
      return { outcome: 'failed', ...empty };
    }

    const now = this.clock.now();
    const rejected: { karat: number; reason: string }[] = [];
    const valid: (GoldObservation & { micro: bigint })[] = [];
    const seen = new Set<number>();
    for (const o of snap.observations) {
      const reason = this.check(o, now, seen);
      if (reason) {
        rejected.push({ karat: o.karat, reason });
        continue;
      }
      seen.add(o.karat);
      valid.push({ ...o, micro: parseRateMicro(o.egpPerGram) });
    }

    // Monotonic per karat + quarantine of implausible jumps against the last accepted reading.
    const prev = await this.latestPerKarat(valid.map((v) => v.karat));
    const accepted = valid.filter((v) => {
      const p = prev.get(v.karat);
      if (!p) return true;
      if (v.observedAt.getTime() < p.observedAt.getTime()) {
        rejected.push({ karat: v.karat, reason: 'older_than_stored' });
        return false;
      }
      if (v.observedAt.getTime() === p.observedAt.getTime()) {
        if (v.micro !== p.micro) {
          this.logger.error(
            `ALERT: conflicting ${v.karat}K values at the same source time; investigate`,
          );
          rejected.push({ karat: v.karat, reason: 'conflict_same_time' });
        }
        return false;
      }
      const diff = v.micro > p.micro ? v.micro - p.micro : p.micro - v.micro;
      if (diff * 10_000n > p.micro * BigInt(this.cfg.quarantineBps)) {
        this.logger.error(
          `ALERT: ${v.karat}K moved beyond ${this.cfg.quarantineBps} bps; quarantined for review`,
        );
        rejected.push({ karat: v.karat, reason: 'quarantined_jump' });
        return false;
      }
      return true;
    });

    // The coin quote follows the same monotonic rule as the per-gram rows.
    let coin = snap.coin && snap.coin.valueMinor > 0n ? snap.coin : undefined;
    if (coin) {
      const last = await this.prisma.coinRate.findFirst({
        orderBy: [{ observedAt: 'desc' }, { id: 'asc' }],
      });
      if (last && last.observedAt.getTime() >= coin.observedAt.getTime())
        coin = undefined;
    }

    if (accepted.length === 0 && !coin) {
      return {
        outcome: rejected.length ? 'rejected' : 'duplicate',
        accepted: [],
        rejected,
      };
    }

    const payload = {
      basis: snap.basis,
      rows: accepted.map((a) => ({
        k: a.karat,
        r: formatRateMicro(a.micro),
        t: a.observedAt.toISOString(),
      })),
      coin: coin
        ? { v: coin.valueMinor.toString(), t: coin.observedAt.toISOString() }
        : null,
    };
    const fingerprint = sha256hex(canonicalJson(payload));

    const stored = await this.prisma.$transaction(async (tx) => {
      const ins = await tx.$queryRaw<{ id: string }[]>`
        INSERT INTO quote_batch (provider, basis, fingerprint, fetched_at)
        VALUES (${this.provider.name}, ${snap.basis.slice(0, 64)}, ${fingerprint}, ${now})
        ON CONFLICT (provider, fingerprint) DO NOTHING RETURNING id`;
      if (!ins[0]) return false;
      const batchId = ins[0].id;
      for (const a of accepted) {
        await tx.goldRate.create({
          data: {
            batchId,
            karat: a.karat,
            egpPerG: formatRateMicro(a.micro),
            observedAt: a.observedAt,
            expiresAt: new Date(a.observedAt.getTime() + this.cfg.maxAgeMs),
          },
        });
      }
      if (coin) {
        await tx.coinRate.create({
          data: {
            batchId,
            valueMinor: coin.valueMinor,
            unit: coin.unit.slice(0, 40),
            source: this.provider.name,
            observedAt: coin.observedAt,
            expiresAt: new Date(coin.observedAt.getTime() + this.cfg.maxAgeMs),
          },
        });
      }
      return true;
    });
    if (rejected.length)
      this.logger.warn(`Partial feed: rejected ${JSON.stringify(rejected)}`);
    return {
      outcome: stored ? 'stored' : 'duplicate',
      accepted: accepted.map((a) => a.karat),
      rejected,
    };
  }

  private check(
    o: GoldObservation,
    now: Date,
    seen: Set<number>,
  ): string | null {
    if (!Number.isInteger(o.karat) || !this.cfg.boardKarats.includes(o.karat))
      return 'unsupported_karat';
    if (seen.has(o.karat)) return 'duplicate_karat';
    try {
      parseRateMicro(o.egpPerGram);
    } catch {
      return 'invalid_rate';
    }
    if (!(o.observedAt instanceof Date) || Number.isNaN(o.observedAt.getTime()))
      return 'invalid_time';
    if (o.observedAt.getTime() > now.getTime() + 120_000) return 'future_time';
    if (o.observedAt.getTime() + this.cfg.maxAgeMs <= now.getTime())
      return 'already_expired';
    return null;
  }

  private async latestPerKarat(karats: number[]) {
    const out = new Map<number, { micro: bigint; observedAt: Date }>();
    if (karats.length === 0) return out;
    const rows = await this.prisma.$queryRaw<
      { karat: number; egp_per_g: string; observed_at: Date }[]
    >`
      SELECT DISTINCT ON (karat) karat, egp_per_g::text, observed_at
      FROM gold_rate WHERE karat = ANY(${karats}::smallint[])
      ORDER BY karat, observed_at DESC, id`;
    for (const r of rows)
      out.set(r.karat, {
        micro: parseRateMicro(r.egp_per_g),
        observedAt: r.observed_at,
      });
    return out;
  }
}
