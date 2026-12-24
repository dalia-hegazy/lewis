import { Injectable, Logger } from '@nestjs/common';
import { Problems } from '../common/problem.js';
import type { Tx } from '../platform/jobs/job-runner.service.js';

export interface LockedStock {
  id: string;
  pieceId: string;
  sku: string;
  onHand: number;
  held: number;
  lowAt: number;
  version: bigint;
}

@Injectable()
export class StockService {
  private readonly logger = new Logger('Stock');

  async lockBySku(
    tx: Tx,
    pieceIds: string[],
  ): Promise<Map<string, LockedStock>> {
    const out = new Map<string, LockedStock>();
    if (pieceIds.length === 0) return out;
    const rows = await tx.$queryRaw<
      {
        id: string;
        piece_id: string;
        sku: string;
        on_hand: number;
        held: number;
        low_at: number;
        version: bigint;
      }[]
    >`
      SELECT s.id, s.piece_id, p.sku, s.on_hand, s.held, s.low_at, s.version
      FROM stock s JOIN piece p ON p.id = s.piece_id
      WHERE s.piece_id = ANY(${pieceIds}::uuid[])
      ORDER BY p.sku
      FOR UPDATE OF s`;
    for (const r of rows) {
      out.set(r.piece_id, {
        id: r.id,
        pieceId: r.piece_id,
        sku: r.sku,
        onHand: r.on_hand,
        held: r.held,
        lowAt: r.low_at,
        version: r.version,
      });
    }
    return out;
  }

  async move(
    tx: Tx,
    s: LockedStock,
    m: {
      causeKey: string;
      physical: number;
      held: number;
      reason: string;
      saleId?: string | null;
      actorId?: string | null;
    },
  ): Promise<boolean> {
    const inserted = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO stock_move (stock_id, sale_id, cause_key, physical_delta, held_delta, reason, actor_id)
      VALUES (${s.id}::uuid, ${m.saleId ?? null}::uuid, ${m.causeKey}, ${m.physical}, ${m.held}, ${m.reason}, ${m.actorId ?? null}::uuid)
      ON CONFLICT (cause_key) DO NOTHING RETURNING id`;
    if (!inserted[0]) return false;
    const onHand = s.onHand + m.physical;
    const held = s.held + m.held;
    if (held < 0 || onHand < held) {
      throw Problems.conflict(
        'stock_invariant',
        'Stock change would break on-hand/held invariants',
      );
    }
    await tx.stock.update({
      where: { id: s.id },
      data: { onHand, held, version: { increment: 1 } },
    });
    const wasAbove = s.onHand - s.held > s.lowAt;
    s.onHand = onHand;
    s.held = held;
    s.version += 1n;
    if (wasAbove && onHand - held <= s.lowAt)
      this.logger.warn(
        `Low stock: ${s.sku} free ${onHand - held} (threshold ${s.lowAt})`,
      );
    return true;
  }

  async reserve(
    tx: Tx,
    s: LockedStock,
    qty: number,
    lineId: string,
    saleId: string,
  ) {
    if (s.onHand - s.held < qty)
      throw Problems.conflict(
        'stock_unavailable',
        `Not enough stock for ${s.sku}`,
      );
    await this.move(tx, s, {
      causeKey: `hold:${lineId}`,
      physical: 0,
      held: qty,
      reason: 'order_hold',
      saleId,
    });
  }

  async release(
    tx: Tx,
    s: LockedStock,
    qty: number,
    lineId: string,
    saleId: string,
    reason = 'hold_released',
  ) {
    await this.move(tx, s, {
      causeKey: `release:${lineId}`,
      physical: 0,
      held: -qty,
      reason,
      saleId,
    });
  }

  async consume(
    tx: Tx,
    s: LockedStock,
    qty: number,
    lineId: string,
    saleId: string,
  ) {
    await this.move(tx, s, {
      causeKey: `consume:${lineId}`,
      physical: -qty,
      held: -qty,
      reason: 'sale_captured',
      saleId,
    });
  }
}
