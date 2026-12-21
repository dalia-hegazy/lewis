import { Inject, Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { randomUUID } from 'node:crypto';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config.js';
import type { AuthenticatedBuyer } from '../common/request-context.js';
import {
  COMMERCE_CONFIG,
  type CommerceConfig,
} from '../commerce/commerce.config.js';
import { CipherService, toBytes } from '../platform/cipher.service.js';
import { Clock } from '../platform/clock.service.js';
import { sha256 } from '../platform/platform.config.js';
import type { Tx } from '../platform/jobs/job-runner.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const SECRET_RE = /^[A-Za-z0-9_-]{43}$/;

@Injectable()
export class BuyerSessionService {
  readonly cookieName: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: CipherService,
    private readonly clock: Clock,
    @Inject(AUTH_CONFIG) private readonly auth: AuthConfig,
    @Inject(COMMERCE_CONFIG) private readonly cfg: CommerceConfig,
  ) {
    this.cookieName = auth.insecureDevCookies ? 'buyer' : '__Host-buyer';
  }

  async authenticate(secret: unknown): Promise<AuthenticatedBuyer | null> {
    if (typeof secret !== 'string' || !SECRET_RE.test(secret)) return null;
    const now = this.clock.now();
    const s = await this.prisma.buyerSession.findUnique({
      where: { secretHash: toBytes(sha256(secret)) },
      include: { buyer: true },
    });
    if (!s || s.revokedAt || s.expiresAt <= now) return null;
    const idle =
      s.scope === 'buyer'
        ? this.cfg.buyerSessionIdleMs
        : this.cfg.guestSessionIdleMs;
    if (now.getTime() - s.lastSeen.getTime() > idle) return null;
    if (s.buyer && (s.buyer.status !== 'active' || s.buyer.epoch !== s.epoch))
      return null;
    if (now.getTime() - s.lastSeen.getTime() > 60_000) {
      await this.prisma.buyerSession.update({
        where: { id: s.id },
        data: { lastSeen: now },
      });
    }
    return {
      sessionId: s.id,
      scope: s.scope as 'guest' | 'buyer',
      buyerId: s.buyerId,
      ownerRef: s.ownerRef,
      contactVerified: s.scope === 'buyer' || s.contactVerifiedAt !== null,
      expiresAt: s.expiresAt,
    };
  }

  async createGuest(res: Response): Promise<AuthenticatedBuyer> {
    return this.issue(res, {
      scope: 'guest',
      buyerId: null,
      ownerRef: randomUUID(),
      epoch: 1,
    });
  }

  async rotate(
    tx: Tx,
    res: Response,
    current: AuthenticatedBuyer,
    change: {
      buyerId?: string;
      buyerEpoch?: number;
      contact?: {
        hash: Uint8Array<ArrayBuffer>;
        cipher: Uint8Array<ArrayBuffer>;
      };
    },
  ): Promise<AuthenticatedBuyer> {
    const now = this.clock.now();
    const prev = await tx.buyerSession.findUniqueOrThrow({
      where: { id: current.sessionId },
    });
    await tx.buyerSession.update({
      where: { id: prev.id },
      data: { revokedAt: now },
    });
    const next = await this.issue(
      res,
      {
        scope: change.buyerId ? 'buyer' : (prev.scope as 'guest' | 'buyer'),
        buyerId: change.buyerId ?? prev.buyerId,
        ownerRef: prev.ownerRef,
        epoch: change.buyerEpoch ?? prev.epoch,
        contact:
          change.contact ??
          (prev.contactHash && prev.contactCipher
            ? {
                hash: toBytes(prev.contactHash),
                cipher: toBytes(prev.contactCipher),
                verifiedAt: prev.contactVerifiedAt,
              }
            : undefined),
      },
      tx,
    );
    const grants = await tx.saleAccess.findMany({
      where: { sessionId: prev.id, revokedAt: null, expiresAt: { gt: now } },
    });
    for (const g of grants) {
      await tx.saleAccess.create({
        data: {
          saleId: g.saleId,
          sessionId: next.sessionId,
          expiresAt: g.expiresAt,
        },
      });
      await tx.saleAccess.update({
        where: { id: g.id },
        data: { revokedAt: now },
      });
    }
    return next;
  }

  async revoke(sessionId: string, res: Response) {
    await this.prisma.buyerSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: this.clock.now() },
    });
    this.clear(res);
  }

  clear(res: Response) {
    res.clearCookie(this.cookieName, this.cookieBase());
  }

  ownerHash(
    b: Pick<AuthenticatedBuyer, 'scope' | 'buyerId' | 'ownerRef'>,
  ): Uint8Array<ArrayBuffer> {
    return this.cipher.digest(
      'owner',
      b.scope === 'buyer' && b.buyerId
        ? `buyer:${b.buyerId}`
        : `guest:${b.ownerRef}`,
    );
  }

  guestOwnerHash(ownerRef: string) {
    return this.cipher.digest('owner', `guest:${ownerRef}`);
  }

  private async issue(
    res: Response,
    p: {
      scope: 'guest' | 'buyer';
      buyerId: string | null;
      ownerRef: string;
      epoch: number;
      contact?: {
        hash: Uint8Array<ArrayBuffer>;
        cipher: Uint8Array<ArrayBuffer>;
        verifiedAt?: Date | null;
      };
    },
    tx?: Tx,
  ): Promise<AuthenticatedBuyer> {
    const db = tx ?? this.prisma;
    const now = this.clock.now();
    const secret = this.cipher.randomToken(32);
    const life =
      p.scope === 'buyer'
        ? this.cfg.buyerSessionAbsoluteMs
        : this.cfg.guestSessionIdleMs;
    const expiresAt = new Date(now.getTime() + life);
    const s = await db.buyerSession.create({
      data: {
        secretHash: toBytes(sha256(secret)),
        scope: p.scope,
        buyerId: p.buyerId,
        ownerRef: p.ownerRef,
        epoch: p.epoch,
        createdAt: now,
        lastSeen: now,
        expiresAt,
        contactHash: p.contact?.hash ?? null,
        contactCipher: p.contact?.cipher ?? null,
        contactVerifiedAt: p.contact ? (p.contact.verifiedAt ?? now) : null,
      },
    });
    res.cookie(this.cookieName, secret, {
      ...this.cookieBase(),
      expires: expiresAt,
    });
    return {
      sessionId: s.id,
      scope: p.scope,
      buyerId: p.buyerId,
      ownerRef: p.ownerRef,
      contactVerified: p.scope === 'buyer' || !!p.contact,
      expiresAt,
    };
  }

  private cookieBase() {
    return {
      httpOnly: true,
      secure: !this.auth.insecureDevCookies,
      sameSite: 'lax' as const,
      path: '/',
    };
  }
}
