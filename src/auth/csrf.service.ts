import { Inject, Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { AppRequest } from '../common/request-context.js';
import { AUTH_CONFIG, type AuthConfig } from './auth.config.js';
import { CookieService } from './cookie.service.js';

const SECRET_RE = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes, base64url

@Injectable()
export class CsrfService {
  constructor(
    @Inject(AUTH_CONFIG) private readonly cfg: AuthConfig,
    private readonly cookies: CookieService,
  ) {}

  private secretFrom(req: AppRequest): string | null {
    const v: unknown = req.cookies?.[this.cfg.csrfCookie];
    return typeof v === 'string' && SECRET_RE.test(v) ? v : null;
  }

  issue(req: AppRequest, res: Response): string {
    let secret = this.secretFrom(req);
    if (!secret) {
      secret = randomBytes(32).toString('base64url');
      this.cookies.setCsrfSecret(res, secret);
    }
    return this.mask(secret);
  }

  rotate(res: Response) {
    this.cookies.setCsrfSecret(res, randomBytes(32).toString('base64url'));
  }

  verify(req: AppRequest): boolean {
    const secret = this.secretFrom(req);
    const header = req.headers['x-csrftoken'];
    if (
      !secret ||
      typeof header !== 'string' ||
      header.length === 0 ||
      header.length > 128
    ) {
      return false;
    }
    const raw = Buffer.from(header, 'base64url');
    if (raw.length !== 64) return false;
    const pad = raw.subarray(0, 32);
    const masked = raw.subarray(32);
    const unmasked = Buffer.alloc(32);
    for (let i = 0; i < 32; i++) unmasked[i] = masked[i] ^ pad[i];
    return timingSafeEqual(unmasked, Buffer.from(secret, 'base64url'));
  }

  private mask(secret: string): string {
    const s = Buffer.from(secret, 'base64url');
    const pad = randomBytes(32);
    const masked = Buffer.alloc(32);
    for (let i = 0; i < 32; i++) masked[i] = s[i] ^ pad[i];
    return Buffer.concat([pad, masked]).toString('base64url');
  }
}
