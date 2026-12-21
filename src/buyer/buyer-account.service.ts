import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { AuditService, loginSubject } from '../auth/audit.service.js';
import { PasswordService } from '../auth/password.service.js';
import { ThrottleService } from '../auth/throttle.service.js';
import { Problems } from '../common/problem.js';
import type { AuthenticatedBuyer } from '../common/request-context.js';
import { toBytes } from '../platform/cipher.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  BuyerIdentityService,
  challengeFailed,
  type RegisterPayload,
} from './buyer-identity.service.js';
import { BuyerSessionService } from './buyer-session.service.js';
import type {
  PasswordLoginDto,
  RegisterDto,
  ResetPasswordDto,
} from './buyer.dto.js';

const throttleKey = (email: string) => `buyer:${email}`;

@Injectable()
export class BuyerAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly identity: BuyerIdentityService,
    private readonly sessions: BuyerSessionService,
    private readonly passwords: PasswordService,
    private readonly throttle: ThrottleService,
    private readonly audit: AuditService,
  ) {}

  private findByEmail(email: string) {
    return this.prisma.buyer.findUnique({
      where: { emailHash: toBytes(this.identity.contactHash(email)) },
    });
  }

  async register(
    session: AuthenticatedBuyer,
    dto: RegisterDto,
    requestId: string,
  ): Promise<{ challengeId: string }> {
    await this.identity.assertBudget(session, dto.email);
    const existing = await this.findByEmail(dto.email);
    const deliver = !existing?.passwordHash && existing?.status !== 'suspended';
    const payload: RegisterPayload | undefined = deliver
      ? {
          passwordHash: await this.passwords.hash(dto.password),
          ...(dto.phone ? { phone: dto.phone } : {}),
        }
      : undefined;
    return this.identity.issue(session, 'register', dto.email, requestId, {
      deliver,
      payload,
    });
  }

  async login(
    session: AuthenticatedBuyer,
    dto: PasswordLoginDto,
    res: Response,
    ip: string,
    requestId: string,
  ): Promise<{ scope: string; expiresAt: string }> {
    const key = throttleKey(dto.email);
    await this.throttle.assertAllowed(key, ip);
    const buyer = await this.findByEmail(dto.email);
    const ok = await this.passwords.verify(buyer?.passwordHash, dto.password);
    if (!buyer || !ok || !buyer.verifiedAt || buyer.status !== 'active') {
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

  async forgot(
    session: AuthenticatedBuyer,
    email: string,
    requestId: string,
  ): Promise<{ challengeId: string }> {
    await this.identity.assertBudget(session, email);
    const buyer = await this.findByEmail(email);
    const deliver = !!buyer && !!buyer.verifiedAt && buyer.status === 'active';
    return this.identity.issue(session, 'password_reset', email, requestId, {
      deliver,
    });
  }

  async reset(
    session: AuthenticatedBuyer,
    dto: ResetPasswordDto,
    requestId: string,
  ): Promise<void> {
    const { challenge, now } = await this.identity.verifyProof(
      session,
      dto.challengeId,
      dto.proof,
      ['password_reset'],
    );
    const passwordHash = await this.passwords.hash(dto.password);
    const buyerId = await this.prisma.$transaction(async (tx) => {
      const used = await tx.challenge.updateMany({
        where: { id: challenge.id, usedAt: null },
        data: { usedAt: now },
      });
      if (used.count !== 1) throw challengeFailed();
      const buyer = await tx.buyer.findUnique({
        where: { emailHash: toBytes(challenge.contactHash) },
      });
      if (!buyer || buyer.status !== 'active') throw challengeFailed();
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
    await this.audit.record({
      actorId: null,
      action: 'buyer_password_reset',
      subject: `buyer:${buyerId}`,
      outcome: 'success',
      requestId,
    });
  }
}
