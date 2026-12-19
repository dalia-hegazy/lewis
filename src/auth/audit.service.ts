import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';

export interface AuditEntry {
  actorId: string | null;
  action: string;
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
