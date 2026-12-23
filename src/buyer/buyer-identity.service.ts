import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { randomInt, timingSafeEqual } from 'node:crypto';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config.js';
import { AuditService } from '../auth/audit.service.js';
import { SMS_SENDER, type SmsSender } from '../auth/sms/sms-sender.js';
import { Problems } from '../common/problem.js';
import type { AuthenticatedBuyer } from '../common/request-context.js';
import { CipherService, toBytes } from '../platform/cipher.service.js';
import { Clock } from '../platform/clock.service.js';
import { MessageService } from '../platform/messaging/message.service.js';
import {
  SECRET_SMS,
  SECRET_TEMPLATES,
} from '../platform/messaging/templates.js';
import type { Tx } from '../platform/jobs/job-runner.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BuyerSessionService } from './buyer-session.service.js';
import type { ChallengeDto } from './buyer.dto.js';

const MAX_ATTEMPTS = 5;
const MAX_PER_SESSION = 5;
const MAX_PER_CONTACT = 5;
const WINDOW_MS = 60 * 60_000;
const RECOVERY_GRANT_MS = 24 * 60 * 60_000;

export type ChallengePurpose =
  'signin' | 'checkout' | 'order_recovery' | 'register' | 'password_reset';

export interface RegisterPayload {
  passwordHash: string;
  phone: string;
}

export interface ChallengeContact {
  email: string;
  /** Where the SMS code goes: the new number (register) or the number on file (password_reset). */
  phone?: string;
}

export interface Proofs {
  proof: string;
  smsProof?: string;
}

export const challengeFailed = () =>
  Problems.conflict('challenge_failed', 'The code is wrong, used or expired');

const DIGITS = 1_000_000;
const newCode = () => randomInt(0, DIGITS).toString().padStart(6, '0');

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
    @Inject(AUTH_CONFIG) private readonly auth: AuthConfig,
    @Inject(SMS_SENDER) private readonly sms: SmsSender,
  ) {}

  get ttlSeconds() {
    return Math.round(this.auth.otpTtlMs / 1000);
  }

  contactHash(email: string) {
    return this.cipher.digest('email', email);
  }

  phoneHash(phone: string) {
    return this.cipher.digest('phone', phone);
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
    await this.assertBudget(session, [this.contactHash(dto.email)]);
    let saleId: string | null = null;
    let deliver = true;
    if (dto.purpose === 'signin') {
      // Email-code sign-in never creates an account: only a fully registered one can use it.
      const buyer = await this.prisma.buyer.findUnique({
        where: { emailHash: this.contactHash(dto.email) },
      });
      deliver = isRegistered(buyer);
    }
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
    return this.issue(session, dto.purpose, { email: dto.email }, requestId, {
      deliver,
      saleId,
    });
  }

  async assertBudget(
    session: AuthenticatedBuyer,
    contactHashes: Uint8Array<ArrayBuffer>[],
  ) {
    const since = new Date(this.clock.now().getTime() - WINDOW_MS);
    const counts = await Promise.all([
      this.prisma.challenge.count({
        where: { sessionId: session.sessionId, createdAt: { gte: since } },
      }),
      ...contactHashes.map((h) =>
        this.prisma.challenge.count({
          where: { contactHash: h, createdAt: { gte: since } },
        }),
      ),
    ]);
    const [bySession, ...byContact] = counts;
    if (
      bySession >= MAX_PER_SESSION ||
      byContact.some((n) => n >= MAX_PER_CONTACT)
    )
      throw Problems.rateLimited(15 * 60, 'challenge_limited');
  }

  /**
   * Creates and sends a challenge. With deliver=false nothing is stored or sent, but the caller
   * still gets a challengeId, so the response is the same whether or not an account exists.
   */
  async issue(
    session: AuthenticatedBuyer,
    purpose: ChallengePurpose,
    contact: ChallengeContact,
    requestId: string,
    opts: { deliver: boolean; saleId?: string | null; payload?: unknown },
  ): Promise<{ challengeId: string }> {
    const now = this.clock.now();
    const id = crypto.randomUUID();
    const minutes = Math.round(this.auth.otpTtlMs / 60_000);
    const emailCode = purpose === 'password_reset' ? null : newCode();
    const smsCode =
      purpose === 'register' || purpose === 'password_reset' ? newCode() : null;
    if (opts.deliver) {
      if (smsCode && !contact.phone)
        throw new Error(`Challenge ${purpose} needs a phone number`);
      await this.prisma.$transaction([
        this.prisma.challenge.updateMany({
          where: { sessionId: session.sessionId, purpose, usedAt: null },
          data: { usedAt: now },
        }),
        this.prisma.challenge.create({
          data: {
            id,
            sessionId: session.sessionId,
            purpose,
            contactHash: this.contactHash(contact.email),
            contactCipher: this.cipher.seal(
              { email: contact.email },
              `challenge:${id}`,
            ),
            // password_reset has only an SMS code, and it is the primary proof.
            proofHash: this.proofHash(id, emailCode ?? smsCode!),
            smsProofHash:
              emailCode && smsCode ? this.smsProofHash(id, smsCode) : null,
            saleId: opts.saleId ?? null,
            payloadCipher:
              opts.payload === undefined
                ? null
                : this.cipher.seal(opts.payload, `challenge-payload:${id}`),
            createdAt: now,
            expiresAt: new Date(now.getTime() + this.auth.otpTtlMs),
          },
        }),
      ]);
      if (emailCode) {
        const t = SECRET_TEMPLATES.buyer_proof(emailCode, minutes);
        await this.messages
          .sendSecretEmail(contact.email, t.subject, t.text)
          .catch((e: unknown) =>
            this.logger.error(
              `Verification email not accepted (request ${requestId})`,
              String(e),
            ),
          );
      }
      if (smsCode) {
        const text =
          purpose === 'register'
            ? SECRET_SMS.register(smsCode, minutes)
            : SECRET_SMS.password_reset(smsCode, minutes);
        await this.sms
          .send(contact.phone!, text)
          .catch((e: unknown) =>
            this.logger.error(
              `Verification SMS not accepted (request ${requestId})`,
              String(e),
            ),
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

  /**
   * Counts the attempt first, then compares every required code in constant time.
   * A challenge with an SMS proof (register) fails unless both codes match.
   */
  async verifyProof(
    session: AuthenticatedBuyer,
    challengeId: string,
    proofs: Proofs,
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
    const primaryOk = same(c.proofHash, this.proofHash(c.id, proofs.proof));
    const smsOk = c.smsProofHash
      ? same(c.smsProofHash, this.smsProofHash(c.id, proofs.smsProof ?? ''))
      : true;
    if (!primaryOk || !smsOk) throw challengeFailed();
    const email = this.cipher.open<{ email: string }>(
      c.contactCipher,
      `challenge:${c.id}`,
    ).email;
    const payload = c.payloadCipher
      ? this.cipher.open<unknown>(c.payloadCipher, `challenge-payload:${c.id}`)
      : undefined;
    return { challenge: c, email, payload, now };
  }

  /** N02: confirms an email code for signin, checkout contact or order recovery. */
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
      now,
    } = await this.verifyProof(session, challengeId, { proof }, [
      'signin',
      'checkout',
      'order_recovery',
    ]);
    const next = await this.prisma.$transaction(async (tx) => {
      await this.markUsed(tx, c.id, now);

      if (c.purpose === 'signin') {
        const buyer = await tx.buyer.findUnique({
          where: { emailHash: toBytes(c.contactHash) },
        });
        if (buyer?.status === 'suspended') throw suspended();
        if (!buyer || !isRegistered(buyer)) throw challengeFailed();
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

  /**
   * Finishes registration. The account, its password and its phone exist only after
   * both the SMS code and the email code are confirmed on the session that asked for them.
   */
  async confirmRegistration(
    session: AuthenticatedBuyer,
    challengeId: string,
    proofs: { phoneProof: string; emailProof: string },
    res: Response,
    requestId: string,
  ): Promise<{ scope: string; expiresAt: string }> {
    const {
      challenge: c,
      email,
      payload,
      now,
    } = await this.verifyProof(
      session,
      challengeId,
      { proof: proofs.emailProof, smsProof: proofs.phoneProof },
      ['register'],
    );
    const reg = payload as RegisterPayload;
    const { next, buyerId } = await this.prisma.$transaction(async (tx) => {
      await this.markUsed(tx, c.id, now);
      const phoneHash = this.phoneHash(reg.phone);
      const byEmail = await tx.buyer.findUnique({
        where: { emailHash: toBytes(c.contactHash) },
      });
      const byPhone = await tx.buyer.findUnique({ where: { phoneHash } });
      if (byEmail?.status === 'suspended') throw suspended();
      if (byEmail && !canRegisterOver(byEmail)) throw challengeFailed();
      if (byPhone && byPhone.id !== byEmail?.id) throw challengeFailed();

      const id = byEmail?.id ?? crypto.randomUUID();
      const data = {
        verifiedAt: now,
        passwordHash: reg.passwordHash,
        passwordChangedAt: now,
        phoneHash,
        phoneCipher: this.cipher.seal(
          { phone: reg.phone },
          `buyer-phone:${id}`,
        ),
      };
      const buyer = byEmail
        ? await tx.buyer.update({
            where: { id },
            data: { ...data, epoch: { increment: 1 } },
          })
        : await tx.buyer.create({
            data: {
              id,
              emailHash: toBytes(c.contactHash),
              emailCipher: this.cipher.seal({ email }, `buyer:${id}`),
              ...data,
            },
          });
      if (byEmail)
        await tx.buyerSession.updateMany({
          where: { buyerId: id, revokedAt: null },
          data: { revokedAt: now },
        });
      const rotated = await this.sessions.rotate(tx, res, session, {
        buyerId: buyer.id,
        buyerEpoch: buyer.epoch,
      });
      await this.adoptGuestCart(tx, session.ownerRef, buyer.id);
      return { next: rotated, buyerId: buyer.id };
    });
    await this.audit.record({
      actorId: null,
      action: 'buyer_confirm_register',
      subject: `buyer:${buyerId}`,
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
    const phone = buyer.phoneCipher
      ? this.cipher.open<{ phone: string }>(
          buyer.phoneCipher,
          `buyer-phone:${buyer.id}`,
        ).phone
      : null;
    const [user, domain] = email.split('@');
    return {
      id: buyer.id,
      maskedEmail: `${user.slice(0, 1)}***@${domain}`,
      maskedPhone: phone ? maskPhone(phone) : null,
    };
  }

  openPhone(buyer: { id: string; phoneCipher: Uint8Array | null }) {
    return buyer.phoneCipher
      ? this.cipher.open<{ phone: string }>(
          buyer.phoneCipher,
          `buyer-phone:${buyer.id}`,
        ).phone
      : null;
  }

  openEmail(buyer: { id: string; emailCipher: Uint8Array }) {
    return this.cipher.open<{ email: string }>(
      buyer.emailCipher,
      `buyer:${buyer.id}`,
    ).email;
  }

  async verifiedEmail(b: AuthenticatedBuyer): Promise<string | null> {
    if (b.scope === 'buyer' && b.buyerId) {
      const buyer = await this.prisma.buyer.findUnique({
        where: { id: b.buyerId },
      });
      return buyer ? this.openEmail(buyer) : null;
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

  /** Sign-in adopts the guest cart only when the buyer has no open cart (N30 is still open). */
  async adoptGuestCart(tx: Tx, ownerRef: string, buyerId: string) {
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

  async markUsed(tx: Tx, challengeId: string, now: Date) {
    const used = await tx.challenge.updateMany({
      where: { id: challengeId, usedAt: null },
      data: { usedAt: now },
    });
    if (used.count !== 1) throw challengeFailed();
  }

  private proofHash(challengeId: string, code: string) {
    return this.cipher.digest('challenge-proof', `${challengeId}:${code}`);
  }

  private smsProofHash(challengeId: string, code: string) {
    return this.cipher.digest('challenge-sms-proof', `${challengeId}:${code}`);
  }
}

type BuyerRow = {
  status: string;
  verifiedAt: Date | null;
  passwordHash: string | null;
  phoneHash: Uint8Array | null;
} | null;

/** A complete account: both contacts verified at registration, and a password. */
export function isRegistered(b: BuyerRow): boolean {
  return (
    !!b &&
    b.status === 'active' &&
    !!b.verifiedAt &&
    !!b.passwordHash &&
    !!b.phoneHash
  );
}

/** An email-only record from before registration required a phone can be completed by registering. */
export function canRegisterOver(b: NonNullable<BuyerRow>): boolean {
  return b.status === 'active' && (!b.passwordHash || !b.phoneHash);
}

const suspended = () =>
  Problems.forbidden('account_suspended', 'This account is suspended');

function same(a: Uint8Array, b: Uint8Array) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function maskPhone(phone: string) {
  return `${phone.slice(0, phone.startsWith('+1') ? 2 : 3)} ••• ••• ${phone.slice(-4)}`;
}
