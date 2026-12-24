import { Inject, Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { BuyerSessionService } from '../buyer/buyer-session.service.js';
import { CatalogReader } from '../catalog/catalog.reader.js';
import { priceView } from '../catalog/catalog.service.js';
import { Problems } from '../common/problem.js';
import type { AuthenticatedBuyer } from '../common/request-context.js';
import { RatesService } from '../feed/rates.service.js';
import { Clock } from '../platform/clock.service.js';
import { IdempotencyService } from '../platform/idempotency.service.js';
import type { Tx } from '../platform/jobs/job-runner.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { COMMERCE_CONFIG, type CommerceConfig } from './commerce.config.js';

const SKU_RE = /^[A-Z0-9-]{1,48}$/;

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: BuyerSessionService,
    private readonly reader: CatalogReader,
    private readonly rates: RatesService,
    private readonly clock: Clock,
    private readonly idem: IdempotencyService,
    @Inject(COMMERCE_CONFIG) private readonly cfg: CommerceConfig,
  ) {}

  async create(
    buyer: AuthenticatedBuyer | undefined,
    res: Response,
    key: string,
  ) {
    const b = buyer ?? (await this.sessions.createGuest(res));
    const ownerHash = this.sessions.ownerHash(b);
    const now = this.clock.now();
    const out = await this.prisma.$transaction(async (tx) =>
      this.idem.run(tx, `buyer:${b.ownerRef}`, 'X01', key, {}, async () => {
        const open = await tx.cart.findFirst({
          where: { ownerHash, closed: false },
        });
        if (open && open.expiresAt > now)
          return { resourceId: open.id, statusCode: 200 };
        if (open)
          await tx.cart.update({
            where: { id: open.id },
            data: { closed: true },
          });
        const c = await tx.cart.create({
          data: {
            ownerHash,
            buyerId: b.buyerId,
            expiresAt: new Date(now.getTime() + this.cfg.guestCartMs),
          },
        });
        return { resourceId: c.id, statusCode: 201 };
      }),
    );
    return { status: out.statusCode, cart: await this.view(out.resourceId!) };
  }

  async owned(b: AuthenticatedBuyer, tx?: Tx, lock = false) {
    const db = tx ?? this.prisma;
    const ownerHash = this.sessions.ownerHash(b);
    if (lock && tx) {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM cart WHERE owner_hash = ${ownerHash} AND NOT closed FOR UPDATE`;
      if (!rows[0]) throw Problems.notFound();
    }
    const cart = await db.cart.findFirst({
      where: { ownerHash, closed: false },
      include: { lines: { include: { piece: true } } },
    });
    if (!cart || cart.expiresAt <= this.clock.now()) throw Problems.notFound();
    return cart;
  }

  async get(b: AuthenticatedBuyer) {
    const c = await this.owned(b);
    return this.view(c.id);
  }

  async setQty(
    b: AuthenticatedBuyer,
    sku: string,
    qty: number,
    ifMatch: bigint,
    key: string,
  ) {
    if (!SKU_RE.test(sku)) throw Problems.notFound();
    const out = await this.prisma.$transaction(async (tx) =>
      this.idem.run(
        tx,
        `buyer:${b.ownerRef}`,
        'X03',
        key,
        { sku, qty, ifMatch: ifMatch.toString() },
        async () => {
          const cart = await this.owned(b, tx, true);
          if (cart.revision !== ifMatch)
            throw Problems.preconditionFailed(`"${cart.revision}"`);
          const editionId = await this.reader.liveEditionId(tx);
          const [l] = editionId
            ? await this.reader.listings(editionId, { skus: [sku] }, tx)
            : [];
          if (!l || !l.listed) throw Problems.notFound();
          const p = this.reader.price(l, await this.rates.snapshot());
          if (p.totalMinor === undefined)
            throw Problems.rule(
              'not_purchasable',
              'This piece is available by inquiry only',
            );
          if (qty > l.free)
            throw Problems.conflict(
              'stock_unavailable',
              'Not enough stock for the requested quantity',
            );
          await tx.cartLine.upsert({
            where: { cartId_pieceId: { cartId: cart.id, pieceId: l.pieceId } },
            create: { cartId: cart.id, pieceId: l.pieceId, qty },
            update: { qty },
          });
          await this.touch(tx, cart.id);
          return { resourceId: cart.id, statusCode: 200 };
        },
      ),
    );
    return this.view(out.resourceId!);
  }

  async remove(
    b: AuthenticatedBuyer,
    sku: string,
    ifMatch: bigint,
    key: string,
  ) {
    if (!SKU_RE.test(sku)) throw Problems.notFound();
    const out = await this.prisma.$transaction(async (tx) =>
      this.idem.run(
        tx,
        `buyer:${b.ownerRef}`,
        'X04',
        key,
        { sku, ifMatch: ifMatch.toString() },
        async () => {
          const cart = await this.owned(b, tx, true);
          if (cart.revision !== ifMatch)
            throw Problems.preconditionFailed(`"${cart.revision}"`);
          const line = cart.lines.find((x) => x.piece.sku === sku);
          if (!line) throw Problems.notFound();
          await tx.cartLine.delete({ where: { id: line.id } });
          await this.touch(tx, cart.id);
          return { resourceId: cart.id, statusCode: 200 };
        },
      ),
    );
    return this.view(out.resourceId!);
  }

  private async touch(tx: Tx, cartId: string) {
    await tx.cart.update({
      where: { id: cartId },
      data: {
        revision: { increment: 1 },
        expiresAt: new Date(this.clock.now().getTime() + this.cfg.guestCartMs),
      },
    });
  }

  async view(cartId: string) {
    const cart = await this.prisma.cart.findUniqueOrThrow({
      where: { id: cartId },
      include: {
        lines: { include: { piece: true }, orderBy: { piece: { sku: 'asc' } } },
      },
    });
    const editionId = await this.reader.liveEditionId();
    const listings =
      editionId && cart.lines.length
        ? await this.reader.listings(editionId, {
            skus: cart.lines.map((l) => l.piece.sku),
          })
        : [];
    const snap = await this.rates.snapshot();
    const bySku = new Map(listings.map((l) => [l.sku, l]));
    return {
      id: cart.id,
      revision: Number(cart.revision),
      expiresAt: cart.expiresAt.toISOString(),
      lines: cart.lines.map((line) => {
        const l = bySku.get(line.piece.sku);
        const p = l ? this.reader.price(l, snap) : undefined;
        return {
          sku: line.piece.sku,
          qty: line.qty,
          title: l?.title,
          available: !!l && !!p && this.reader.eligible(l, p, line.qty),
          ...(p ? { price: priceView(p) } : {}),
        };
      }),
    };
  }
}
