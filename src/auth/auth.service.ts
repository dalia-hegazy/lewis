import { Inject, Injectable, Logger } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { Problems } from '../common/problem.js';
import type {
  AuthenticatedStaff,
  StaffRole,
} from '../common/request-context.js';
import { AUTH_CONFIG, type AuthConfig } from './auth.config.js';
import { AuditService, loginSubject } from './audit.service.js';
import { OtpService } from './otp.service.js';
import { PasswordService } from './password.service.js';
import { SMS_SENDER, type SmsSender } from './sms/sms-sender.js';
import { ThrottleService } from './throttle.service.js';

export interface RequestMeta {
  ip: string;
  requestId: string;
}

export interface LoginResult {
  token: string;
  role: StaffRole;
  expiresAt: Date;
}

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const LAST_SEEN_GRANULARITY_MS = 30_000;

type OtpPurpose = 'login' | 'step_up';

const sha256 = (s: string) => createHash('sha256').update(s).digest();
// Prisma wants Uint8Array<ArrayBuffer>; Buffer's type is looser, so copy.
const bytes = (b: Buffer): Uint8Array<ArrayBuffer> => new Uint8Array(b);

class ChallengeAlreadyUsed extends Error {}

@Injectable()
export class AuthService {
  private readonly logger = new Logger('Auth');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CONFIG) private readonly cfg: AuthConfig,
    private readonly passwords: PasswordService,
    private readonly otp: OtpService,
    private readonly throttle: ThrottleService,
    private readonly audit: AuditService,
    @Inject(SMS_SENDER) private readonly sms: SmsSender,
  ) {}

  private async checkPassword(login: string, password: string) {
    const staff = await this.prisma.staff.findUnique({ where: { login } });
    const ok = await this.passwords.verify(staff?.passwordHash, password);
    return staff && staff.enabled && ok ? staff : null;
  }

  async requestOtp(
    login: string,
    password: string,
    meta: RequestMeta,
  ): Promise<void> {
    await this.throttle.assertAllowed(login, meta.ip);

    const staff = await this.checkPassword(login, password);
    if (!staff) {
      await this.throttle.recordFailure(login, meta.ip);
      await this.audit.record({
        actorId: null,
        action: 'otp_request',
        subject: loginSubject(login),
        outcome: 'failure',
        requestId: meta.requestId,
      });
      return;
    }

    const subject = `staff:${staff.id}`;
    if (!staff.phone) {
      this.logger.warn(
        `Staff ${staff.id} has no phone number, so no code was sent.`,
      );
      await this.audit.record({
        actorId: staff.id,
        action: 'otp_request',
        subject,
        outcome: 'no_phone',
        requestId: meta.requestId,
      });
      return;
    }

    await this.issueCode(staff.id, staff.phone, 'login', subject, meta);
  }

  /**
   * Step-up (D020/D121): a signed-in publisher/reviewer asks for a fresh code before an
   * approval (publish, refund decision, coverage decision). Same throttles as sign-in.
   */
  async requestStepUp(
    current: AuthenticatedStaff,
    meta: RequestMeta,
  ): Promise<void> {
    const staff = await this.prisma.staff.findUnique({
      where: { id: current.id },
    });
    if (!staff?.enabled) throw Problems.unauthenticated();
    if (!staff.phone)
      throw Problems.rule(
        'no_phone',
        'No verified phone on this staff account',
      );
    await this.issueCode(
      staff.id,
      staff.phone,
      'step_up',
      `staff:${staff.id}`,
      meta,
    );
  }

  /** Consume a step-up code once. Call inside the approval command before any change. */
  async verifyStepUp(
    staffId: string,
    code: string,
    meta: RequestMeta,
  ): Promise<void> {
    await this.throttle.assertAllowed(`step-up:${staffId}`, meta.ip);
    const ok = await this.consumeCode(staffId, code, 'step_up');
    await this.audit.record({
      actorId: staffId,
      action: 'step_up',
      subject: `staff:${staffId}`,
      outcome: ok ? 'success' : 'failure',
      requestId: meta.requestId,
    });
    if (!ok) {
      await this.throttle.recordFailure(`step-up:${staffId}`, meta.ip);
      throw Problems.stepUpFailed();
    }
  }

  private async issueCode(
    staffId: string,
    phone: string,
    purpose: OtpPurpose,
    subject: string,
    meta: RequestMeta,
  ) {
    const now = new Date();
    const windowStart = new Date(now.getTime() - this.cfg.throttleWindowMs);
    const recent = await this.prisma.otpChallenge.findMany({
      where: { staffId, purpose, createdAt: { gte: windowStart } },
      orderBy: { createdAt: 'desc' },
      take: this.cfg.otpMaxRequests,
      select: { createdAt: true },
    });
    if (recent.length > 0) {
      const sinceLast = now.getTime() - recent[0].createdAt.getTime();
      if (sinceLast < this.cfg.otpResendCooldownMs) {
        throw Problems.rateLimited(
          (this.cfg.otpResendCooldownMs - sinceLast) / 1000,
          'otp_cooldown',
        );
      }
    }
    if (recent.length >= this.cfg.otpMaxRequests) {
      const lifts =
        recent[this.cfg.otpMaxRequests - 1].createdAt.getTime() +
        this.cfg.throttleWindowMs;
      throw Problems.rateLimited(
        (lifts - now.getTime()) / 1000,
        'otp_rate_limited',
      );
    }

    const id = randomUUID();
    const code = this.otp.generateCode();
    await this.prisma.$transaction([
      // Only the newest code of this purpose is ever valid
      this.prisma.otpChallenge.updateMany({
        where: { staffId, purpose, consumedAt: null },
        data: { consumedAt: now },
      }),
      this.prisma.otpChallenge.create({
        data: {
          id,
          staffId,
          purpose,
          codeHash: bytes(this.otp.hash(id, code)),
          createdAt: now,
          expiresAt: new Date(now.getTime() + this.cfg.otpTtlMs),
        },
      }),
    ]);

    const action = purpose === 'login' ? 'otp_request' : 'step_up_request';
    try {
      const minutes = Math.round(this.cfg.otpTtlMs / 60_000);
      const what = purpose === 'login' ? 'sign-in' : 'approval';
      await this.sms.send(
        phone,
        `Lewis Jewelry: your ${what} code is ${code}. It expires in ${minutes} minutes. Never share it.`,
      );
      await this.audit.record({
        actorId: staffId,
        action,
        subject,
        outcome: 'success',
        requestId: meta.requestId,
      });
    } catch (err) {
      this.logger.error(
        `SMS provider failed for staff ${staffId} (request ${meta.requestId})`,
        String(err),
      );
      await this.audit.record({
        actorId: staffId,
        action,
        subject,
        outcome: 'send_failed',
        requestId: meta.requestId,
      });
    }
  }

  /** Count the attempt, compare in constant time, then consume exactly once. */
  private async consumeCode(
    staffId: string,
    code: string,
    purpose: OtpPurpose,
  ): Promise<{ id: string } | null> {
    const now = new Date();
    const challenge = await this.prisma.otpChallenge.findFirst({
      where: { staffId, purpose, consumedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
    });
    if (!challenge) return null;
    const counted = await this.prisma.otpChallenge.updateMany({
      where: {
        id: challenge.id,
        consumedAt: null,
        attempts: { lt: this.cfg.otpMaxAttempts },
      },
      data: { attempts: { increment: 1 } },
    });
    if (counted.count !== 1) return null;
    if (!this.otp.matches(challenge.id, code, challenge.codeHash)) return null;
    if (purpose === 'step_up') {
      const used = await this.prisma.otpChallenge.updateMany({
        where: { id: challenge.id, consumedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (used.count !== 1) return null;
    }
    return { id: challenge.id };
  }

  async login(
    login: string,
    password: string,
    otp: string,
    meta: RequestMeta,
  ): Promise<LoginResult> {
    await this.throttle.assertAllowed(login, meta.ip);

    const staff = await this.checkPassword(login, password);
    if (!staff) return this.fail(login, null, meta);

    const now = new Date();
    const challenge = await this.consumeCode(staff.id, otp, 'login');
    if (!challenge) return this.fail(login, staff.id, meta);

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(now.getTime() + this.cfg.sessionTtlMs);
    try {
      await this.prisma.$transaction(async (tx) => {
        const used = await tx.otpChallenge.updateMany({
          where: { id: challenge.id, consumedAt: null, expiresAt: { gt: now } },
          data: { consumedAt: now },
        });
        if (used.count !== 1) throw new ChallengeAlreadyUsed();
        await tx.staffSession.create({
          data: {
            staffId: staff.id,
            tokenHash: bytes(sha256(token)),
            epoch: staff.authEpoch,
            createdAt: now,
            lastSeen: now,
            expiresAt,
          },
        });
      });
    } catch (err) {
      if (err instanceof ChallengeAlreadyUsed)
        return this.fail(login, staff.id, meta);
      throw err;
    }

    await this.throttle.clear(login, meta.ip);
    await this.audit.record({
      actorId: staff.id,
      action: 'login',
      subject: `staff:${staff.id}`,
      outcome: 'success',
      requestId: meta.requestId,
    });
    return { token, role: staff.role as StaffRole, expiresAt };
  }

  private async fail(
    login: string,
    staffId: string | null,
    meta: RequestMeta,
  ): Promise<never> {
    await this.throttle.recordFailure(login, meta.ip);
    await this.audit.record({
      actorId: staffId,
      action: 'login',
      subject: staffId ? `staff:${staffId}` : loginSubject(login),
      outcome: 'failure',
      requestId: meta.requestId,
    });
    throw Problems.invalidCredentials();
  }

  async authenticate(token: string): Promise<AuthenticatedStaff | null> {
    if (!TOKEN_RE.test(token)) return null;
    const now = new Date();
    const session = await this.prisma.staffSession.findUnique({
      where: { tokenHash: bytes(sha256(token)) },
      include: { staff: true },
    });
    if (!session) return null;
    if (session.revokedAt !== null) return null;
    if (session.expiresAt.getTime() <= now.getTime()) return null;
    if (now.getTime() - session.lastSeen.getTime() > this.cfg.sessionIdleMs) {
      await this.prisma.staffSession.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: now },
      });
      return null;
    }
    if (!session.staff.enabled) return null;
    if (session.epoch !== session.staff.authEpoch) return null;

    if (now.getTime() - session.lastSeen.getTime() > LAST_SEEN_GRANULARITY_MS) {
      await this.prisma.staffSession.update({
        where: { id: session.id },
        data: { lastSeen: now },
      });
    }
    return {
      id: session.staff.id,
      login: session.staff.login,
      role: session.staff.role as StaffRole,
      sessionId: session.id,
      sessionExpiresAt: session.expiresAt,
    };
  }

  async logout(staff: AuthenticatedStaff, meta: RequestMeta): Promise<void> {
    await this.prisma.staffSession.updateMany({
      where: { id: staff.sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.record({
      actorId: staff.id,
      action: 'logout',
      subject: `staff:${staff.id}`,
      outcome: 'success',
      requestId: meta.requestId,
    });
  }
}
