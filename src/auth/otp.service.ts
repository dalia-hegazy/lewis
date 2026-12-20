import { Inject, Injectable } from '@nestjs/common';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { AUTH_CONFIG, type AuthConfig } from './auth.config.js';

@Injectable()
export class OtpService {
  constructor(@Inject(AUTH_CONFIG) private readonly cfg: AuthConfig) {}

  generateCode(): string {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  hash(challengeId: string, code: string): Buffer {
    return createHmac('sha256', this.cfg.secret)
      .update(`otp:${challengeId}:${code}`)
      .digest();
  }

  matches(challengeId: string, code: string, storedHash: Uint8Array): boolean {
    const candidate = this.hash(challengeId, code);
    const stored = Buffer.from(storedHash);
    return (
      stored.length === candidate.length && timingSafeEqual(stored, candidate)
    );
  }
}
