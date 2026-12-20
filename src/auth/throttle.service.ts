import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { Problems } from '../common/problem.js';
import { AUTH_CONFIG, type AuthConfig } from './auth.config.js';

const sha256hex = (s: string) => createHash('sha256').update(s).digest('hex');

@Injectable()
export class ThrottleService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CONFIG) private readonly cfg: AuthConfig,
  ) {}

  private buckets(login: string, ip: string) {
    return {
      pair: sha256hex(`pair|${login}|${ip}`),
      ip: sha256hex(`ip|${ip}`),
    };
  }

  async assertAllowed(
    login: string,
    ip: string,
    now = new Date(),
  ): Promise<void> {
    const b = this.buckets(login, ip);
    const since = new Date(now.getTime() - this.cfg.throttleWindowMs);
    let retryMs = 0;

    for (const [bucket, max] of [
      [b.pair, this.cfg.loginMaxFailures],
      [b.ip, this.cfg.ipMaxFailures],
    ] as const) {
      const recent = await this.prisma.authFailure.findMany({
        where: { bucket, atTime: { gte: since } },
        orderBy: { atTime: 'desc' },
        take: max,
        select: { atTime: true },
      });
      if (recent.length >= max) {
        const lifts =
          recent[max - 1].atTime.getTime() + this.cfg.throttleWindowMs;
        retryMs = Math.max(retryMs, lifts - now.getTime());
      }
    }
    if (retryMs > 0)
      throw Problems.rateLimited(retryMs / 1000, 'login_throttled');
  }

  async recordFailure(
    login: string,
    ip: string,
    now = new Date(),
  ): Promise<void> {
    const b = this.buckets(login, ip);
    await this.prisma.authFailure.createMany({
      data: [
        { bucket: b.pair, atTime: now },
        { bucket: b.ip, atTime: now },
      ],
    });
    if (Math.random() < 0.02) {
      const cutoff = new Date(now.getTime() - 24 * 60 * 60_000);
      await this.prisma.authFailure.deleteMany({
        where: { atTime: { lt: cutoff } },
      });
    }
  }

  async clear(login: string, ip: string): Promise<void> {
    await this.prisma.authFailure.deleteMany({
      where: { bucket: this.buckets(login, ip).pair },
    });
  }
}
