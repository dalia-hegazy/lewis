import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';

export interface AuditEntry {
  actorId: string | null;
  action: string;
  /** Opaque typed reference, e.g. `staff:<uuid>`, `sale:<uuid>`. Never raw passwords, codes or PII. */
  subject: string;
  outcome: string;
  requestId: string;
  digest?: string | null;
}

export const loginSubject = (login: string) =>
  `login:${createHash('sha256').update(login).digest('hex').slice(0, 16)}`;

@Injectable()
export class AuditService {
  private readonly logger = new Logger('Audit');

  constructor(private readonly prisma: PrismaService) {}

  /** Security evidence outside a business transaction. Failure is logged, never breaks sign-in. */
  async record(e: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditEvent.create({ data: this.row(e) });
    } catch (err) {
      this.logger.error(
        `Could not write audit event ${e.action} (request ${e.requestId})`,
        String(err),
      );
    }
  }

  /** D021: commit the business change and its audit entry together. */
  async recordTx(tx: Prisma.TransactionClient, e: AuditEntry): Promise<void> {
    await tx.auditEvent.create({ data: this.row(e) });
  }

  private row(e: AuditEntry) {
    return {
      actorId: e.actorId,
      action: e.action.slice(0, 80),
      subject: e.subject.slice(0, 140),
      outcome: e.outcome.slice(0, 40),
      requestId: e.requestId,
      digest: e.digest ?? null,
    };
  }
}
