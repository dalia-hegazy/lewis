import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';

export interface AuditEntry {
  actorId: string | null;
  action: string;
  /** e.g. `staff:<uuid>` or `login:<hash prefix>`. Never raw passwords or codes. */
  subject: string;
  outcome: 'success' | 'failure' | 'no_phone' | 'send_failed';
  requestId: string;
}

export const loginSubject = (login: string) =>
  `login:${createHash('sha256').update(login).digest('hex').slice(0, 16)}`;

@Injectable()
export class AuditService {
  private readonly logger = new Logger('Audit');

  constructor(private readonly prisma: PrismaService) {}

  /** Audit trouble must never break the sign-in flow itself, so it is only logged. */
  async record(e: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditEvent.create({
        data: {
          actorId: e.actorId,
          action: e.action,
          subject: e.subject,
          outcome: e.outcome,
          requestId: e.requestId,
        },
      });
    } catch (err) {
      this.logger.error(`Could not write audit event ${e.action} (request ${e.requestId})`, String(err));
    }
  }
}
