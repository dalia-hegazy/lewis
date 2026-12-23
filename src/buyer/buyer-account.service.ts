import { Injectable, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { AuditService, loginSubject } from '../auth/audit.service.js';
import { PasswordService } from '../auth/password.service.js';
import { ThrottleService } from '../auth/throttle.service.js';
import { Problems } from '../common/problem.js';
import type { AuthenticatedBuyer } from '../common/request-context.js';
import { toBytes } from '../platform/cipher.service.js';
import { MessageService } from '../platform/messaging/message.service.js';
import { SECRET_TEMPLATES } from '../platform/messaging/templates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  BuyerIdentityService,
  canRegisterOver,
  isRegistered,
  type RegisterPayload,
} from './buyer-identity.service.js';
import { BuyerSessionService } from './buyer-session.service.js';
import {
  parseLogin,
  type LoginIdentifier,
  type PasswordLoginDto,
  type RegisterDto,
  type ResetPasswordDto,
} from './buyer.dto.js';

const throttleKey = (login: string) => `buyer:${login}`;

@Injectable()
export class BuyerAccountService {
  private readonly logger = new Logger('BuyerAccount');

  constructor(
    private readonly prisma: PrismaService,
    private readonly identity: BuyerIdentityService,
    private readonly sessions: BuyerSessionService,
    private readonly passwords: PasswordService,
    private readonly throttle: ThrottleService,
    private readonly audit: AuditService,
    private readonly messages: MessageService,
  ) {}

  private find(id: LoginIdentifier) {
    return this.prisma.buyer.findUnique({
      where:
        'email' in id
          ? { emailHash: toBytes(this.identity.contactHash(id.email)) }
          : { phoneHash: toBytes(this.identity.phoneHash(id.phone)) },
    });
  }

  /**
   * Same 202 whatever exists. Codes go out only when neither the email nor the phone
   * belongs to a complete account, so registration cannot be used to probe for accounts.
   */
  async register(
    session: AuthenticatedBuyer,
    dto: RegisterDto,
    requestId: string,
  ): Promise<{ challengeId: string }> {
    await this.identity.assertBudget(session, [
      this.identity.contactHash(dto.email),
      this.identity.phoneHash(dto.phone),
    ]);
    const [byEmail, byPhone] = await Promise.all([
      this.find({ email: dto.email }),
      this.find({ phone: dto.phone }),
    ]);
    const deliver =
      (!byEmail || canRegisterOver(byEmail)) &&
      (!byPhone || byPhone.id === byEmail?.id);
    const payload: RegisterPayload | undefined = deliver
      ? {
          passwordHash: await this.passwords.hash(dto.password),
          phone: dto.phone,
        }
      : undefined;
    return this.identity.issue(
      session,
      'register',
      { email: dto.email, phone: dto.phone },
      requestId,
      { deliver, payload },
    );
  }

  async login(
    session: AuthenticatedBuyer,
    dto: PasswordLoginDto,
    res: Response,
    ip: string,
    requestId: string,
  ): Promise<{ scope: string; expiresAt: string }> {
    const key = throttleKey(dto.login);
    await this.throttle.assertAllowed(key, ip);
    const buyer = await this.find(parseLogin(dto.login));
    const ok = await this.passwords.verify(buyer?.passwordHash, dto.password);
    if (!buyer || !ok || !isRegistered(buyer)) {
      await this.throttle.recordFailure(key, ip);
      await this.audit.record({
        actorId: null,
        action: 'buyer_login',
        subject: buyer ? `buyer:${buyer.id}` : loginSubject(key),
        outcome: 'failure',
        requestId,
      });
      throw Problems.invalidCredentials();
    }
    const next = await this.prisma.$transaction(async (tx) => {
      const rotated = await this.sessions.rotate(tx, res, session, {
        buyerId: buyer.id,
        buyerEpoch: buyer.epoch,
      });
      await this.identity.adoptGuestCart(tx, session.ownerRef, buyer.id);
      return rotated;
    });
    await this.throttle.clear(key, ip);
    await this.audit.record({
      actorId: null,
      action: 'buyer_login',
      subject: `buyer:${buyer.id}`,
      outcome: 'success',
      requestId,
    });
    return { scope: next.scope, expiresAt: next.expiresAt.toISOString() };
  }

  /** The reset code always goes by SMS to the number on file, whichever identifier was typed. */
  async forgot(
    session: AuthenticatedBuyer,
    login: string,
    requestId: string,
  ): Promise<{ challengeId: string }> {
    const id = parseLogin(login);
    const buyer = await this.find(id);
    const deliver = isRegistered(buyer);
    const email = buyer ? this.identity.openEmail(buyer) : null;
    const phone = buyer ? this.identity.openPhone(buyer) : null;
    await this.identity.assertBudget(session, [
      'email' in id
        ? this.identity.contactHash(id.email)
        : this.identity.phoneHash(id.phone),
      ...(email ? [this.identity.contactHash(email)] : []),
    ]);
    return this.identity.issue(
      session,
      'password_reset',
      { email: email ?? '', phone: phone ?? undefined },
      requestId,
      { deliver },
    );
  }

  async reset(
    session: AuthenticatedBuyer,
    dto: ResetPasswordDto,
    requestId: string,
  ): Promise<void> {
    const { challenge, email, now } = await this.identity.verifyProof(
      session,
      dto.challengeId,
      { proof: dto.proof },
      ['password_reset'],
    );
    const passwordHash = await this.passwords.hash(dto.password);
    const buyerId = await this.prisma.$transaction(async (tx) => {
      await this.identity.markUsed(tx, challenge.id, now);
      const buyer = await tx.buyer.findUnique({
        where: { emailHash: toBytes(challenge.contactHash) },
      });
      if (!buyer || buyer.status !== 'active')
        throw Problems.conflict(
          'challenge_failed',
          'The code is wrong, used or expired',
        );
      await tx.buyer.update({
        where: { id: buyer.id },
        data: {
          passwordHash,
          passwordChangedAt: now,
          epoch: { increment: 1 },
        },
      });
      await tx.buyerSession.updateMany({
        where: { buyerId: buyer.id, revokedAt: null },
        data: { revokedAt: now },
      });
      return buyer.id;
    });
    const t = SECRET_TEMPLATES.password_changed();
    await this.messages
      .sendSecretEmail(email, t.subject, t.text)
      .catch((e: unknown) =>
        this.logger.error(
          `Password-changed notice not accepted (request ${requestId})`,
          String(e),
        ),
      );
    await this.audit.record({
      actorId: null,
      action: 'buyer_password_reset',
      subject: `buyer:${buyerId}`,
      outcome: 'success',
      requestId,
    });
  }
}
