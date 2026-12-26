import { Inject, Injectable } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { PLATFORM_CONFIG, type PlatformConfig } from './platform.config.js';

const VERSION = 1;

@Injectable()
export class CipherService {
  constructor(@Inject(PLATFORM_CONFIG) private readonly cfg: PlatformConfig) {}

  seal(plain: unknown, aad: string): Uint8Array<ArrayBuffer> {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.cfg.dataKey, iv);
    c.setAAD(Buffer.from(aad));
    const ct = Buffer.concat([
      c.update(JSON.stringify(plain), 'utf8'),
      c.final(),
    ]);
    return new Uint8Array(
      Buffer.concat([Buffer.from([VERSION]), iv, c.getAuthTag(), ct]),
    );
  }

  open<T>(box: Uint8Array, aad: string): T {
    const b = Buffer.from(box);
    if (b[0] !== VERSION) throw new Error('Unknown cipher version');
    const d = createDecipheriv(
      'aes-256-gcm',
      this.cfg.dataKey,
      b.subarray(1, 13),
    );
    d.setAAD(Buffer.from(aad));
    d.setAuthTag(b.subarray(13, 29));
    return JSON.parse(
      Buffer.concat([d.update(b.subarray(29)), d.final()]).toString('utf8'),
    ) as T;
  }

  digest(purpose: string, value: string): Uint8Array<ArrayBuffer> {
    return new Uint8Array(
      createHmac('sha256', this.cfg.digestKey)
        .update(`${purpose}\u0000${value}`)
        .digest(),
    );
  }

  sign(purpose: string, value: string): string {
    return createHmac('sha256', this.cfg.digestKey)
      .update(`sig\u0000${purpose}\u0000${value}`)
      .digest('base64url');
  }

  verifySignature(purpose: string, value: string, sig: string): boolean {
    const a = Buffer.from(this.sign(purpose, value));
    const b = Buffer.from(sig);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  randomToken(bytes = 32): string {
    return randomBytes(bytes).toString('base64url');
  }
}

export const toBytes = (b: Buffer | Uint8Array): Uint8Array<ArrayBuffer> =>
  new Uint8Array(b);
