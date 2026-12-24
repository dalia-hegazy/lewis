import { Injectable } from '@nestjs/common';
import { AuditService } from '../auth/audit.service.js';
import { Problems } from '../common/problem.js';
import { Clock } from '../platform/clock.service.js';
import type { Tx } from '../platform/jobs/job-runner.service.js';
import { MessageService } from '../platform/messaging/message.service.js';
import { StockService } from './stock.service.js';

export type SaleState =
  | 'awaiting'
  | 'review'
  | 'confirmed'
  | 'packing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'expired';

export interface LockedSale {
  id: string;
  ref: string;
  state: SaleState;
  total: bigint;
  currency: string;
  expiresAt: Date;
  version: bigint;
}

@Injectable()
export class SaleEffects {
  constructor(
    private readonly stock: StockService,
    private readonly messages: MessageService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async lockSale(tx: Tx, saleId: string): Promise<LockedSale> {
    const rows = await tx.$queryRaw<
      {
        id: string;
        ref: string;
        state: SaleState;
        total: bigint;
        currency: string;
        expires_at: Date;
        version: bigint;
      }[]
    >`
      SELECT id, ref, state, total, currency, expires_at, version FROM sale WHERE id = ${saleId}::uuid FOR UPDATE`;
    const r = rows[0];
    if (!r) throw Problems.notFound();
    return {
      id: r.id,
      ref: r.ref,
      state: r.state,
      total: r.total,
      currency: r.currency,
      expiresAt: r.expires_at,
      version: r.version,
    };
  }

  private async lines(tx: Tx, saleId: string) {
    return tx.saleLine.findMany({
      where: { saleId },
      include: { hold: true },
      orderBy: { piece: { sku: 'asc' } },
    });
  }

  async setState(
    tx: Tx,
    sale: LockedSale,
    state: SaleState,
    reviewReason?: string,
  ) {
    await tx.sale.update({
      where: { id: sale.id },
      data: {
        state,
        version: { increment: 1 },
        ...(reviewReason !== undefined ? { reviewReason } : {}),
      },
    });
    sale.state = state;
    sale.version += 1n;
  }

  async confirm(tx: Tx, sale: LockedSale, requestId: string) {
    const lines = await this.lines(tx, sale.id);
    if (lines.some((l) => l.hold?.state !== 'active'))
      throw new Error('reservation_lost');
    const locked = await this.stock.lockBySku(
      tx,
      lines.map((l) => l.pieceId),
    );
    for (const l of lines) {
      await this.stock.consume(
        tx,
        locked.get(l.pieceId)!,
        l.qty,
        l.id,
        sale.id,
      );
      await tx.hold.update({
        where: { lineId: l.id },
        data: { state: 'consumed' },
      });
    }
    await tx.redemption.updateMany({
      where: { saleId: sale.id, state: 'held' },
      data: { state: 'used' },
    });
    await this.setState(tx, sale, 'confirmed', '');
    await this.messages.enqueue(tx, {
      eventKey: `order_confirmed:${sale.id}`,
      subjectId: sale.id,
      kind: 'order_confirmed',
      recipientRef: `sale:${sale.id}`,
    });
    await this.audit.recordTx(tx, {
      actorId: null,
      action: 'order_confirmed',
      subject: `sale:${sale.id}`,
      outcome: 'confirmed',
      requestId,
    });
  }

  async releaseAll(tx: Tx, saleId: string, reason: string) {
    const lines = await this.lines(tx, saleId);
    const active = lines.filter((l) => l.hold?.state === 'active');
    if (active.length) {
      const locked = await this.stock.lockBySku(
        tx,
        active.map((l) => l.pieceId),
      );
      for (const l of active) {
        await this.stock.release(
          tx,
          locked.get(l.pieceId)!,
          l.qty,
          l.id,
          saleId,
          reason,
        );
        await tx.hold.update({
          where: { lineId: l.id },
          data: { state: 'released' },
        });
      }
    }
    await tx.redemption.updateMany({
      where: { saleId, state: 'held' },
      data: { state: 'released' },
    });
  }

  async expire(tx: Tx, sale: LockedSale, requestId: string) {
    await this.releaseAll(tx, sale.id, 'order_expired');
    await this.setState(tx, sale, 'expired');
    await this.messages.enqueue(tx, {
      eventKey: `order_expired:${sale.id}`,
      subjectId: sale.id,
      kind: 'order_expired',
      recipientRef: `sale:${sale.id}`,
    });
    await this.audit.recordTx(tx, {
      actorId: null,
      action: 'order_expired',
      subject: `sale:${sale.id}`,
      outcome: 'expired',
      requestId,
    });
  }

  async cancelAwaiting(
    tx: Tx,
    sale: LockedSale,
    actorId: string | null,
    reason: string,
    requestId: string,
  ) {
    await this.releaseAll(tx, sale.id, 'order_cancelled');
    await this.setState(tx, sale, 'cancelled');
    await this.messages.enqueue(tx, {
      eventKey: `order_cancelled:${sale.id}`,
      subjectId: sale.id,
      kind: 'order_cancelled',
      recipientRef: `sale:${sale.id}`,
    });
    await this.audit.recordTx(tx, {
      actorId,
      action: 'order_cancelled',
      subject: `sale:${sale.id}`,
      outcome: reason.slice(0, 40),
      requestId,
    });
  }

  async toReview(tx: Tx, sale: LockedSale, reason: string, requestId: string) {
    if (sale.state === 'review') return;
    await this.setState(tx, sale, 'review', reason);
    await this.messages.enqueue(tx, {
      eventKey: `order_review:${sale.id}:${reason}`,
      subjectId: sale.id,
      kind: 'order_review',
      recipientRef: `sale:${sale.id}`,
    });
    await this.audit.recordTx(tx, {
      actorId: null,
      action: 'order_review',
      subject: `sale:${sale.id}`,
      outcome: reason.slice(0, 40),
      requestId,
    });
  }

  now() {
    return this.clock.now();
  }
}
