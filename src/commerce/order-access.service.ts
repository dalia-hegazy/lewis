import { Injectable } from '@nestjs/common';
import { Problems } from '../common/problem.js';
import type { AuthenticatedBuyer } from '../common/request-context.js';
import { Clock } from '../platform/clock.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class OrderAccess {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  async assertOwner(b: AuthenticatedBuyer, saleId: string): Promise<void> {
    if (!/^[0-9a-f-]{36}$/i.test(saleId)) throw Problems.notFound();
    const sale = await this.prisma.sale.findUnique({
      where: { id: saleId },
      select: { buyerId: true },
    });
    if (!sale) throw Problems.notFound();
    if (b.scope === 'buyer' && b.buyerId && sale.buyerId === b.buyerId) return;
    const grant = await this.prisma.saleAccess.findUnique({
      where: { saleId_sessionId: { saleId, sessionId: b.sessionId } },
    });
    if (grant && !grant.revokedAt && grant.expiresAt > this.clock.now()) return;
    throw Problems.notFound();
  }
}
