import { Injectable, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { decodeCursor, encodeCursor } from '../common/cursor.js';
import { Problems } from '../common/problem.js';
import type { AuthenticatedBuyer } from '../common/request-context.js';
import { CipherService } from '../platform/cipher.service.js';
import { IdempotencyService } from '../platform/idempotency.service.js';
import { MessageService } from '../platform/messaging/message.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OrderAccess } from './order-access.service.js';
import { SaleEffects } from './sale-effects.service.js';

const egp = (minor: bigint) => (Number(minor) / 100).toFixed(2);

@Injectable()
export class OrdersService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: OrderAccess,
    private readonly effects: SaleEffects,
    private readonly cipher: CipherService,
    private readonly idem: IdempotencyService,
    private readonly messages: MessageService,
  ) {}

  onModuleInit() {
    this.messages.registerResolver('sale', async (id) => {
      const sale = await this.prisma.sale.findUnique({
        where: { id },
        include: { shipment: true, attempts: { include: { refunds: true } } },
      });
      if (!sale) return null;
      const buyer = this.cipher.open<{ email: string }>(
        sale.buyerCipher,
        `sale-buyer:${sale.id}`,
      );
      return {
        to: buyer.email,
        vars: {
          ref: sale.ref,
          total: egp(sale.total),
          carrier: sale.shipment?.carrier ?? '',
        },
      };
    });
  }

  async get(b: AuthenticatedBuyer, saleId: string) {
    await this.access.assertOwner(b, saleId);
    return this.view(saleId);
  }

  async view(saleId: string) {
    const s = await this.prisma.sale.findUniqueOrThrow({
      where: { id: saleId },
      include: {
        lines: {
          include: { piece: true, returns: true },
          orderBy: { piece: { sku: 'asc' } },
        },
        attempts: {
          orderBy: { createdAt: 'desc' },
          include: { refunds: { orderBy: { createdAt: 'asc' } } },
        },
        shipment: true,
      },
    });
    const latest = s.attempts[0];
    return {
      id: s.id,
      ref: s.ref,
      state: s.state,
      version: Number(s.version),
      createdAt: s.createdAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      lines: s.lines.map((l) => ({
        id: l.id,
        sku: l.piece.sku,
        qty: l.qty,
        unitMinor: Number(l.unitMinor),
        title: (l.pricing as { title?: string }).title,
      })),
      totals: {
        subtotal: Number(s.subtotal),
        discount: Number(s.discount),
        tax: Number(s.tax),
        delivery: Number(s.delivery),
        total: Number(s.total),
        currency: s.currency,
      },
      ...(latest ? { payment: latest.state } : {}),
      ...(s.shipment
        ? {
            shipment: {
              carrier: s.shipment.carrier,
              tracking: this.cipher.open<{ t: string }>(
                s.shipment.trackingCipher,
                `tracking:${s.shipment.id}`,
              ).t,
              state: s.shipment.state,
            },
          }
        : {}),
      refunds: s.attempts
        .flatMap((a) => a.refunds)
        .filter((r) => r.state !== 'rejected')
        .map((r) => ({ id: r.id, amount: Number(r.amount), state: r.state })),
      returns: s.lines.flatMap((l) =>
        l.returns.map((c) => ({
          id: c.id,
          lineId: c.lineId,
          qty: c.qty,
          state: c.state,
        })),
      ),
    };
  }

  async mine(b: AuthenticatedBuyer, limit = 24, cursor?: string) {
    if (b.scope !== 'buyer' || !b.buyerId)
      throw Problems.forbidden('buyer_required', 'Sign in to list your orders');
    let after: { t: string; id: string } | undefined;
    if (cursor) {
      const c = decodeCursor<{ o: string; t: string; id: string }>(
        this.cipher,
        'my-orders',
        cursor,
      );
      if (c.o !== b.buyerId)
        throw Problems.malformed('cursor_invalid', 'Invalid cursor');
      after = { t: c.t, id: c.id };
    }
    const rows = await this.prisma.sale.findMany({
      where: {
        buyerId: b.buyerId,
        ...(after
          ? {
              OR: [
                { createdAt: { lt: new Date(after.t) } },
                { createdAt: new Date(after.t), id: { lt: after.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: { id: true },
    });
    const page = rows.slice(0, limit);
    const items = [];
    for (const r of page) items.push(await this.view(r.id));
    const last = items.at(-1);
    return {
      items,
      ...(rows.length > limit && last
        ? {
            next: encodeCursor(this.cipher, 'my-orders', {
              o: b.buyerId,
              t: last.createdAt,
              id: last.id,
            }),
          }
        : {}),
    };
  }

  async cancel(
    b: AuthenticatedBuyer,
    saleId: string,
    reason: string,
    key: string,
  ) {
    await this.access.assertOwner(b, saleId);
    await this.prisma.$transaction(async (tx) =>
      this.idem.run(
        tx,
        `buyer:${b.ownerRef}`,
        'X09',
        key,
        { saleId, reason },
        async () => {
          const sale = await this.effects.lockSale(tx, saleId);
          if (sale.state !== 'awaiting') {
            throw Problems.conflict(
              'cancellation_requires_staff',
              'This order can no longer be cancelled online. Contact the store.',
            );
          }
          const open = await tx.attempt.findFirst({
            where: {
              saleId,
              state: { in: ['created', 'pending', 'unknown', 'authorized'] },
            },
          });
          if (open)
            throw Problems.conflict(
              'payment_in_progress',
              'A payment is still being checked. Try again shortly.',
            );
          await this.effects.cancelAwaiting(
            tx,
            sale,
            null,
            `buyer:${reason}`,
            randomUUID(),
          );
          return { resourceId: saleId, statusCode: 200 };
        },
      ),
    );
    return this.view(saleId);
  }
}
