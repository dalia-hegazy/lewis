import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { AuditService } from '../auth/audit.service.js';
import { Problems } from '../common/problem.js';
import type { AuthenticatedBuyer } from '../common/request-context.js';
import {
  COMMERCE_CONFIG,
  type CommerceConfig,
} from '../commerce/commerce.config.js';
import { CipherService, toBytes } from '../platform/cipher.service.js';
import { Clock } from '../platform/clock.service.js';
import { MessageService } from '../platform/messaging/message.service.js';
import { SECRET_TEMPLATES } from '../platform/messaging/templates.js';
import type { Tx } from '../platform/jobs/job-runner.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BuyerSessionService } from './buyer-session.service.js';
import type { ChallengeDto } from './buyer.dto.js';

const PROOF_TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;
const MAX_PER_SESSION = 5;
const MAX_PER_CONTACT = 5;
const WINDOW_MS = 60 * 60_000;
const RECOVERY_GRANT_MS = 24 * 60 * 60_000;

export type ChallengePurpose =
  'signin' | 'checkout' | 'order_recovery' | 'register' | 'password_reset';

export interface RegisterPayload {
  passwordHash: string;
  phone?: string;
}

export const challengeFailed = () =>
  Problems.conflict('challenge_failed', 'The code is wrong, used or expired');

@Injectable()
export class BuyerIdentityService {
  private readonly logger = new Logger('BuyerIdentity');

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: CipherService,
    private readonly clock: Clock,
    private readonly sessions: BuyerSessionService,
    private readonly messages: MessageService,
    private readonly audit: AuditService,
    @Inject(COMMERCE_CONFIG) private readonly cfg: CommerceConfig,
  ) {}

  contactHash(email: string) {
    return this.cipher.digest('email', email);
  }

  async start(
    session: AuthenticatedBuyer,
    dto: ChallengeDto,
    requestId: string,
  ): Promise<{ challengeId: string }> {
    if (dto.purpose === 'order_recovery' && !dto.orderRef) {
      throw Problems.validation({
        orderRef: 'orderRef is required for order_recovery',
      });
    }
    await this.assertBudget(session, dto.email);
    let saleId: string | null = null;
    let deliver = true;
    if (dto.purpose === 'order_recovery') {
      const sale = await this.prisma.sale.findUnique({
        where: { ref: dto.orderRef! },
      });
      const ok =
        sale &&
        this.cipher.open<{ email: string }>(
          sale.buyerCipher,
          `sale-buyer:${sale.id}`,
        ).email === dto.email;
      saleId = ok ? sale.id : null;
      deliver = !!ok;
    }
    return this.issue(session, dto.purpose, dto.email, requestId, {
      deliver,
      saleId,
    });
  }

  async assertBudget(session: AuthenticatedBuyer, email: string) {
    const since = new Date(this.clock.now().getTime() - WINDOW_MS);
    const [bySession, byContact] = await Promise.all([
      this.prisma.challenge.count({
        where: { sessionId: session.sessionId, createdAt: { gte: since } },
      }),
      this.prisma.challenge.count({
        where: {
          contactHash: this.contactHash(email),
          createdAt: { gte: since },
        },
      }),
    ]);
    if (bySession >= MAX_PER_SESSION || byContact >= MAX_PER_CONTACT)
      throw Problems.rateLimited(15 * 60, 'challenge_limited');
  }

  async issue(
    session: AuthenticatedBuyer,
    purpose: ChallengePurpose,
    email: string,
    requestId: string,
    opts: { deliver: boolean; saleId?: string | null; payload?: unknown },
  ): Promise<{ challengeId: string }> {
    const now = this.clock.now();
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const id = crypto.randomUUID();
    if (opts.deliver) {
      await this.prisma.challenge.create({
        data: {
          id,
          sessionId: session.sessionId,
          purpose,
          contactHash: this.contactHash(email),
          contactCipher: this.cipher.seal({ email }, `challenge:${id}`),
          proofHash: this.proofHash(id, code),
          saleId: opts.saleId ?? null,
          payloadCipher:
            opts.payload === undefined
              ? null
              : this.cipher.seal(opts.payload, `challenge-payload:${id}`),
          createdAt: now,
          expiresAt: new Date(now.getTime() + PROOF_TTL_MS),
        },
      });
      try {
        const t =
          purpose === 'password_reset'
            ? SECRET_TEMPLATES.password_reset(code, PROOF_TTL_MS / 60_000)
            : SECRET_TEMPLATES.buyer_proof(code, PROOF_TTL_MS / 60_000);
        await this.messages.sendSecretEmail(email, t.subject, t.text);
      } catch (e) {
        this.logger.error(
          `Verification email not accepted (request ${requestId})`,
          String(e),
        );
      }
    }
    await this.audit.record({
      actorId: null,
      action: `buyer_challenge_${purpose}`,
      subject: `buyer_session:${session.sessionId}`,
      outcome: opts.deliver ? 'issued' : 'suppressed',
      requestId,
    });
    return { challengeId: id };
  }

  async verifyProof(
    session: AuthenticatedBuyer,
    challengeId: string,
    proof: string,
    purposes: readonly ChallengePurpose[],
  ) {
    const now = this.clock.now();
    const c = await this.prisma.challenge.findUnique({
      where: { id: challengeId },
    });
    if (
      !c ||
      c.sessionId !== session.sessionId ||
      !purposes.includes(c.purpose as ChallengePurpose) ||
      c.usedAt ||
      c.expiresAt <= now
    )
      throw challengeFailed();
    const counted = await this.prisma.challenge.updateMany({
      where: { id: c.id, usedAt: null, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (counted.count !== 1) throw challengeFailed();
    const expected = Buffer.from(c.proofHash);
    const got = Buffer.from(this.proofHash(c.id, proof));
    if (expected.length !== got.length || !timingSafeEqual(expected, got))
      throw challengeFailed();
    const email = this.cipher.open<{ email: string }>(
      c.contactCipher,
      `challenge:${c.id}`,
    ).email;
    const payload = c.payloadCipher
      ? this.cipher.open<unknown>(c.payloadCipher, `challenge-payload:${c.id}`)
      : undefined;
    return { challenge: c, email, payload, now };
  }

  async confirm(
    session: AuthenticatedBuyer,
    challengeId: string,
    proof: string,
    res: Response,
    requestId: string,
  ): Promise<{ scope: string; expiresAt: string }> {
    const {
      challenge: c,
      email,
      payload,
      now,
    } = await this.verifyProof(session, challengeId, proof, [
      'signin',
      'checkout',
      'order_recovery',
      'register',
    ]);
    const next = await this.prisma.$transaction(async (tx) => {
      const used = await tx.challenge.updateMany({
        where: { id: c.id, usedAt: null },
        data: { usedAt: now },
      });
      if (used.count !== 1) throw challengeFailed();

      if (c.purpose === 'signin' || c.purpose === 'register') {
        let buyer = await tx.buyer.findUnique({
          where: { emailHash: toBytes(c.contactHash) },
        });
        if (buyer?.status === 'suspended')
          throw Problems.forbidden(
            'account_suspended',
            'This account is suspended',
          );
        if (!buyer) {
          const id = crypto.randomUUID();
          buyer = await tx.buyer.create({
            data: {
              id,
              emailHash: toBytes(c.contactHash),
              emailCipher: this.cipher.seal({ email }, `buyer:${id}`),
              verifiedAt: now,
            },
          });
        } else if (!buyer.verifiedAt) {
          buyer = await tx.buyer.update({
            where: { id: buyer.id },
            data: { verifiedAt: now },
          });
        }
        if (c.purpose === 'register') {
          if (buyer.passwordHash) throw challengeFailed();
          buyer = await this.applyRegistration(
            tx,
            buyer.id,
            payload as RegisterPayload,
            now,
          );
        }
        const rotated = await this.sessions.rotate(tx, res, session, {
          buyerId: buyer.id,
          buyerEpoch: buyer.epoch,
        });
        await this.adoptGuestCart(tx, session.ownerRef, buyer.id);
        return rotated;
      }
      const contact = {
        hash: toBytes(c.contactHash),
        cipher: this.cipher.seal({ email }, `contact:${session.ownerRef}`),
      };
      const rotated = await this.sessions.rotate(tx, res, session, { contact });
      if (c.purpose === 'order_recovery' && c.saleId) {
        await tx.saleAccess.upsert({
          where: {
            saleId_sessionId: {
              saleId: c.saleId,
              sessionId: rotated.sessionId,
            },
          },
          create: {
            saleId: c.saleId,
            sessionId: rotated.sessionId,
            expiresAt: new Date(now.getTime() + RECOVERY_GRANT_MS),
          },
          update: {
            revokedAt: null,
            expiresAt: new Date(now.getTime() + RECOVERY_GRANT_MS),
          },
        });
      }
      return rotated;
    });
    await this.audit.record({
      actorId: null,
      action: `buyer_confirm_${c.purpose}`,
      subject: `buyer_session:${next.sessionId}`,
      outcome: 'success',
      requestId,
    });
    return { scope: next.scope, expiresAt: next.expiresAt.toISOString() };
  }

  async me(b: AuthenticatedBuyer) {
    if (b.scope !== 'buyer' || !b.buyerId)
      throw Problems.forbidden(
        'buyer_required',
        'Sign in to view your account',
      );
    const buyer = await this.prisma.buyer.findUniqueOrThrow({
      where: { id: b.buyerId },
    });
    const { email } = this.cipher.open<{ email: string }>(
      buyer.emailCipher,
      `buyer:${buyer.id}`,
    );
    const [user, domain] = email.split('@');
    return { id: buyer.id, maskedEmail: `${user.slice(0, 1)}***@${domain}` };
  }

  async verifiedEmail(b: AuthenticatedBuyer): Promise<string | null> {
    if (b.scope === 'buyer' && b.buyerId) {
      const buyer = await this.prisma.buyer.findUnique({
        where: { id: b.buyerId },
      });
      return buyer
        ? this.cipher.open<{ email: string }>(
            buyer.emailCipher,
            `buyer:${buyer.id}`,
          ).email
        : null;
    }
    const s = await this.prisma.buyerSession.findUnique({
      where: { id: b.sessionId },
    });
    if (!s?.contactCipher || !s.contactVerifiedAt) return null;
    return this.cipher.open<{ email: string }>(
      s.contactCipher,
      `contact:${s.ownerRef}`,
    ).email;
  }

  async adoptGuestCart(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    ownerRef: string,
    buyerId: string,
  ) {
    const buyerHash = this.sessions.ownerHash({
      scope: 'buyer',
      buyerId,
      ownerRef,
    });
    const existing = await tx.cart.findFirst({
      where: { ownerHash: buyerHash, closed: false },
    });
    if (existing) return;
    const guest = await tx.cart.findFirst({
      where: {
        ownerHash: this.sessions.guestOwnerHash(ownerRef),
        closed: false,
      },
    });
    if (guest) {
      await tx.cart.update({
        where: { id: guest.id },
        data: { ownerHash: buyerHash, buyerId, revision: { increment: 1 } },
      });
    }
  }

  phoneHash(phone: string) {
    return this.cipher.digest('phone', phone);
  }

  private async applyRegistration(
    tx: Tx,
    buyerId: string,
    payload: RegisterPayload,
    now: Date,
  ) {
    let phone:
      | {
          phoneHash: Uint8Array<ArrayBuffer>;
          phoneCipher: Uint8Array<ArrayBuffer>;
        }
      | object = {};
    if (payload.phone) {
      const phoneHash = this.phoneHash(payload.phone);
      const owner = await tx.buyer.findUnique({ where: { phoneHash } });
      if (!owner || owner.id === buyerId)
        phone = {
          phoneHash,
          phoneCipher: this.cipher.seal(
            { phone: payload.phone },
            `buyer-phone:${buyerId}`,
          ),
        };
    }
    return tx.buyer.update({
      where: { id: buyerId },
      data: {
        passwordHash: payload.passwordHash,
        passwordChangedAt: now,
        ...phone,
      },
    });
  }

  private proofHash(challengeId: string, code: string) {
    return this.cipher.digest('challenge-proof', `${challengeId}:${code}`);
  }
}

export const hmac = (k: Buffer, v: string) =>
  createHmac('sha256', k).update(v).digest();
