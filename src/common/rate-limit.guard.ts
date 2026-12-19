import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Problems } from './problem.js';
import type { AppRequest } from './request-context.js';

const KEY = 'lewis:rate-limit';

export const RateLimit = (bucket: string, perMinute: number) =>
  SetMetadata(KEY, { bucket, perMinute });

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly hits = new Map<
    string,
    { windowStart: number; count: number }
  >();
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const rule = this.reflector.getAllAndOverride<
      { bucket: string; perMinute: number } | undefined
    >(KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!rule || process.env.RATE_LIMITS_DISABLED === 'true') return true;
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    const key = `${rule.bucket}|${req.ip ?? 'unknown'}`;
    const now = Date.now();
    const cur = this.hits.get(key);
    if (!cur || now - cur.windowStart >= 60_000) {
      this.hits.set(key, { windowStart: now, count: 1 });
      if (this.hits.size > 50_000) this.hits.clear();
      return true;
    }
    if (++cur.count > rule.perMinute)
      throw Problems.rateLimited((cur.windowStart + 60_000 - now) / 1000);
    return true;
  }
}
