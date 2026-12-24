import { Inject, Injectable } from '@nestjs/common';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { AuditService } from '../auth/audit.service.js';
import { BuyerIdentityService } from '../buyer/buyer-identity.service.js';
import { BuyerSessionService } from '../buyer/buyer-session.service.js';
import { CatalogReader } from '../catalog/catalog.reader.js';
import { ProblemException, Problems } from '../common/problem.js';
import type { AuthenticatedBuyer } from '../common/request-context.js';
import { RatesService } from '../feed/rates.service.js';
import { canonicalJson } from '../platform/canonical-json.js';
import { CipherService, toBytes } from '../platform/cipher.service.js';
import { Clock } from '../platform/clock.service.js';
import { IdempotencyService } from '../platform/idempotency.service.js';
import type { Tx } from '../platform/jobs/job-runner.service.js';
import { sha256 } from '../platform/platform.config.js';
import {
  allocateDiscount,
  promotionAmount,
  type PriceResult,
} from '../pricing/price-engine.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CartService } from './cart.service.js';
import type { CommitDto, DeliveryDto } from './checkout.dto.js';
import { COMMERCE_CONFIG, type CommerceConfig } from './commerce.config.js';
import { StockService } from './stock.service.js';

interface PricedLine {
  sku: string;
  pieceId: string;
  listingId: string;
  editionId: string;
  title: string;
  qty: number;
  unitMinor: bigint;
  lineMinor: bigint;
  discountMinor: bigint;
  price: PriceResult;
  karat: number | null;
  weightMg: number | null;
}

interface Priced {
  editionId: string;
  lines: PricedLine[];
  subtotal: bigint;
  discount: bigint;
  tax: bigint;
  delivery: bigint;
  total: bigint;
  policy: {
    id: string;
    version: number;
    carrier: string;
    zone: string;
    method: string;
    capMinor: bigint;
  };
  promotionId: string | null;
  policyRef: string;
  /** Latest instant the offer may stand (rate expiry, rule validity, policy window, TTL). */
  bound: Date;
}

const REF_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly carts: CartService,
    private readonly reader: CatalogReader,
    private readonly rates: RatesService,
    private readonly stock: StockService,
    private readonly cipher: CipherService,
    private readonly clock: Clock,
    private readonly idem: IdempotencyService,
    private readonly identity: BuyerIdentityService,
    private readonly sessions: BuyerSessionService,
    private readonly audit: AuditService,
    @Inject(COMMERCE_CONFIG) private readonly cfg: CommerceConfig,
  ) {}

  private gate() {
    if (!this.cfg.checkoutEnabled)
      throw Problems.unavailable(
        'checkout_closed',
        'Online checkout is not open yet',
      );
    if (this.cfg.taxMode === 'none')
      throw Problems.unavailable(
        'tax_undetermined',
        'Checkout is unavailable: tax treatment not approved',
      );
  }

  async quote(b: AuthenticatedBuyer, d: DeliveryDto, ifMatch: bigint) {
    this.gate();
    const cart = await this.carts.owned(b);
    if (cart.revision !== ifMatch)
      throw Problems.preconditionFailed(`"${cart.revision}"`);
    if (cart.lines.length === 0)
      throw Problems.rule('cart_empty', 'The cart is empty');
    const priced = await this.price(
      this.prisma as unknown as Tx,
      cart.lines.map((l) => ({
        pieceId: l.pieceId,
        sku: l.piece.sku,
        qty: l.qty,
      })),
      d,
      null,
    );
    const now = this.clock.now();
    const expiresAt = new Date(
      Math.min(now.getTime() + this.cfg.quoteTtlMs, priced.bound.getTime()),
    );
    if (expiresAt.getTime() - now.getTime() < 30_000) {
      throw Problems.unavailable(
        'RATE_STALE',
        'Prices are refreshing. Try again in a moment.',
      );
    }
    const digest = this.digest(b, cart.id, cart.revision, d, priced);
    const id = crypto.randomUUID();
    await this.prisma.checkoutQuote.create({
      data: {
        id,
        cartId: cart.id,
        revision: cart.revision,
        policyId: priced.policy.id,
        digest: toBytes(digest),
        totals: this.totalsJson(priced),
        contextCipher: this.cipher.seal(
          { delivery: d, lines: this.linesSnapshot(priced) },
          `quote:${id}`,
        ),
        createdAt: now,
        expiresAt,
      },
    });
    return {
      quoteToken: `${id}.${this.cipher.sign('quote', `${id}:${digest.toString('hex')}`)}`,
      expiresAt: expiresAt.toISOString(),
      totals: this.totalsJson(priced),
      policyRef: priced.policyRef,
      lines: priced.lines.map((l) => ({
        sku: l.sku,
        title: l.title,
        qty: l.qty,
        unitMinor: Number(l.unitMinor),
        lineMinor: Number(l.lineMinor),
      })),
      delivery: {
        carrier: priced.policy.carrier,
        method: priced.policy.method,
        zone: priced.policy.zone,
      },
    };
  }

  async commit(
    b: AuthenticatedBuyer,
    dto: CommitDto,
    ifMatch: bigint,
    key: string,
    requestId: string,
  ): Promise<{ saleId: string; status: number }> {
    this.gate();
    if (!b.contactVerified)
      throw Problems.forbidden(
        'contact_unverified',
        'Verify your email before placing the order',
      );
    const email = await this.identity.verifiedEmail(b);
    if (!email)
      throw Problems.forbidden(
        'contact_unverified',
        'Verify your email before placing the order',
      );
    if (dto.delivery?.email && dto.delivery.email !== email) {
      throw Problems.rule(
        'email_mismatch',
        'Use the email address you verified',
        { 'delivery.email': 'not the verified address' },
      );
    }
    const [quoteId, sig] = dto.quoteToken.split('.');
    if (!quoteId || !sig || !/^[0-9a-f-]{36}$/.test(quoteId))
      throw Problems.conflict('QUOTE_CHANGED', 'Review total');

    const out = await this.prisma.$transaction(
      async (tx) =>
        this.idem.run(
          tx,
          `buyer:${b.ownerRef}`,
          'X06',
          key,
          { ...dto, ifMatch: ifMatch.toString() },
          async () => {
            const now = this.clock.now();
            const cart = await this.carts.owned(b, tx, true);
            if (cart.revision !== ifMatch)
              throw Problems.preconditionFailed(`"${cart.revision}"`);
            const q = await tx.$queryRaw<
              {
                id: string;
                cart_id: string;
                revision: bigint;
                digest: Uint8Array;
                expires_at: Date;
                consumed_at: Date | null;
              }[]
            >`
            SELECT id, cart_id, revision, digest, expires_at, consumed_at FROM checkout_quote WHERE id = ${quoteId}::uuid FOR UPDATE`;
            const quote = q[0];
            const changed = () =>
              Problems.conflict('QUOTE_CHANGED', 'Review total');
            if (
              !quote ||
              quote.cart_id !== cart.id ||
              quote.revision !== cart.revision ||
              quote.consumed_at
            )
              throw changed();
            if (
              !this.cipher.verifySignature(
                'quote',
                `${quote.id}:${Buffer.from(quote.digest).toString('hex')}`,
                sig,
              )
            )
              throw changed();
            if (quote.expires_at <= now)
              throw Problems.conflict(
                'QUOTE_EXPIRED',
                'The offer expired. Review the total again.',
              );

            const wanted = cart.lines.map((l) => ({
              pieceId: l.pieceId,
              sku: l.piece.sku,
              qty: l.qty,
            }));
            const locked = await this.stock.lockBySku(
              tx,
              wanted.map((w) => w.pieceId),
            );
            const priced = await this.price(tx, wanted, dto.delivery, locked);
            if (dto.acceptedPolicy !== priced.policyRef) throw changed();
            const digest = this.digest(
              b,
              cart.id,
              cart.revision,
              dto.delivery,
              priced,
            );
            if (!timingSafeEqual(digest, Buffer.from(quote.digest)))
              throw changed();
            if (
              this.cfg.maxOrderMinor !== null &&
              priced.total > this.cfg.maxOrderMinor
            ) {
              throw Problems.rule(
                'over_merchant_limit',
                'This order exceeds the online order limit',
              );
            }

            let redemptionPromo: string | null = null;
            if (priced.promotionId) {
              await tx.$queryRaw`SELECT id FROM promotion WHERE id = ${priced.promotionId}::uuid FOR UPDATE`;
              const promo = await tx.promotion.findUniqueOrThrow({
                where: { id: priced.promotionId },
              });
              const used = await tx.redemption.count({
                where: {
                  promotionId: promo.id,
                  state: { in: ['held', 'used'] },
                },
              });
              if (!promo.enabled || used >= promo.maxUses) throw changed();
              redemptionPromo = promo.id;
            }

            const saleId = crypto.randomUUID();
            const ref = this.newRef();
            const billing = dto.delivery.billing ?? dto.delivery.shipping;
            await tx.sale.create({
              data: {
                id: saleId,
                ref,
                cartId: cart.id,
                editionId: priced.editionId,
                state: 'awaiting',
                buyerCipher: this.cipher.seal(
                  {
                    email,
                    phone: dto.delivery.phone,
                    shipping: dto.delivery.shipping,
                    billing,
                  },
                  `sale-buyer:${saleId}`,
                ),
                policyRef: priced.policyRef,
                subtotal: priced.subtotal,
                discount: priced.discount,
                tax: priced.tax,
                delivery: priced.delivery,
                total: priced.total,
                expiresAt: new Date(now.getTime() + this.cfg.paymentWindowMs),
                createdAt: now,
                buyerId: b.scope === 'buyer' ? b.buyerId : null,
                quoteId: quote.id,
                shippingPolicyId: priced.policy.id,
              },
            });
            for (const l of priced.lines) {
              const lineId = crypto.randomUUID();
              await tx.saleLine.create({
                data: {
                  id: lineId,
                  editionId: priced.editionId,
                  saleId,
                  listingId: l.listingId,
                  pieceId: l.pieceId,
                  qty: l.qty,
                  unitMinor: l.unitMinor,
                  discountMinor: l.discountMinor,
                  pricing: this.pricingSnapshot(l, priced),
                },
              });
              await tx.hold.create({ data: { lineId, state: 'active' } });
              const s = locked.get(l.pieceId);
              if (!s)
                throw Problems.conflict(
                  'stock_unavailable',
                  `Not enough stock for ${l.sku}`,
                );
              await this.stock.reserve(tx, s, l.qty, lineId, saleId);
            }
            if (redemptionPromo)
              await tx.redemption.create({
                data: { saleId, promotionId: redemptionPromo, state: 'held' },
              });
            if (b.scope !== 'buyer') {
              await tx.saleAccess.create({
                data: {
                  saleId,
                  sessionId: b.sessionId,
                  expiresAt: new Date(now.getTime() + this.cfg.orderAccessMs),
                },
              });
            }
            await tx.checkoutQuote.update({
              where: { id: quote.id },
              data: { consumedAt: now },
            });
            await tx.cart.update({
              where: { id: cart.id },
              data: { closed: true, revision: { increment: 1 } },
            });
            await this.audit.recordTx(tx, {
              actorId: null,
              action: 'order_created',
              subject: `sale:${saleId}`,
              outcome: 'awaiting',
              requestId,
              digest: Buffer.from(digest).toString('hex'),
            });
            return { resourceId: saleId, statusCode: 201 };
          },
        ),
      { timeout: 15_000 },
    );
    return { saleId: out.resourceId!, status: out.statusCode };
  }

  private async price(
    tx: Tx,
    wanted: { pieceId: string; sku: string; qty: number }[],
    d: DeliveryDto,
    locked: Map<string, { onHand: number; held: number }> | null,
  ): Promise<Priced> {
    const now = this.clock.now();
    const editionId = await this.reader.liveEditionId(tx);
    if (!editionId)
      throw Problems.unavailable(
        'catalog_unavailable',
        'The catalogue is not published',
      );
    const listings = await this.reader.listings(
      editionId,
      { skus: wanted.map((w) => w.sku) },
      tx,
    );
    const snap = await this.rates.snapshot();
    const bySku = new Map(listings.map((l) => [l.sku, l]));
    const problems: Record<string, string> = {};
    let bound = new Date(now.getTime() + this.cfg.quoteTtlMs);
    const lines: PricedLine[] = [];
    for (const w of [...wanted].sort((a, b) => (a.sku < b.sku ? -1 : 1))) {
      const l = bySku.get(w.sku);
      if (!l) {
        problems[w.sku] = 'withdrawn';
        continue;
      }
      const free = locked
        ? locked.get(l.pieceId)
          ? locked.get(l.pieceId)!.onHand - locked.get(l.pieceId)!.held
          : 0
        : l.free;
      const p = this.reader.price(l, snap);
      if (!l.listed || p.totalMinor === undefined)
        problems[w.sku] = p.reason ?? 'unavailable';
      else if (free < w.qty) problems[w.sku] = 'insufficient_stock';
      if (problems[w.sku]) continue;
      if (p.rateId) {
        const r = snap.rates.get(l.karat!);
        if (r && r.expiresAt < bound) bound = r.expiresAt;
      }
      if (l.rule?.validUntil && l.rule.validUntil < bound)
        bound = l.rule.validUntil;
      lines.push({
        sku: l.sku,
        pieceId: l.pieceId,
        listingId: l.listingId,
        editionId,
        title: l.title,
        qty: w.qty,
        unitMinor: p.totalMinor!,
        lineMinor: p.totalMinor! * BigInt(w.qty),
        discountMinor: 0n,
        price: p,
        karat: l.karat,
        weightMg: l.weightMg,
      });
    }
    // D087: never silently drop or substitute a line; the buyer must resolve it first.
    if (Object.keys(problems).length) {
      throw new ProblemException(
        409,
        'cart_lines_unavailable',
        'Some items changed. Review your cart.',
        problems,
      );
    }
    const subtotal = lines.reduce((s, l) => s + l.lineMinor, 0n);

    if (d.shipping.country !== 'EG')
      throw Problems.rule(
        'destination_unsupported',
        'We only deliver within Egypt for now',
        { 'shipping.country': 'unsupported' },
      );
    const policy = await tx.shippingPolicy.findFirst({
      where: {
        zone: d.shipping.zone,
        method: d.method,
        state: 'active',
        startsAt: { lte: now },
        endsAt: { gt: now },
      },
      orderBy: { startsAt: 'desc' },
    });
    if (!policy)
      throw Problems.rule(
        'destination_unsupported',
        'No insured delivery for this destination and method',
        { 'shipping.zone': 'not covered' },
      );
    if (policy.endsAt < bound) bound = policy.endsAt;

    let discount = 0n;
    let promotionId: string | null = null;
    if (d.coupon) {
      const promo = await tx.promotion.findUnique({
        where: { code: d.coupon },
      });
      const used = promo
        ? await tx.redemption.count({
            where: { promotionId: promo.id, state: { in: ['held', 'used'] } },
          })
        : 0;
      const ok =
        promo &&
        promo.enabled &&
        promo.startsAt <= now &&
        promo.endsAt > now &&
        subtotal >= promo.minMinor &&
        used < promo.maxUses;
      if (!ok)
        throw Problems.rule(
          'coupon_invalid',
          'This code cannot be used for this order',
          { coupon: 'invalid' },
        );
      discount = promotionAmount(
        promo.kind as 'bps' | 'fixed',
        promo.value,
        subtotal,
      );
      promotionId = promo.id;
      if (promo.endsAt < bound) bound = promo.endsAt;
      const alloc = allocateDiscount(
        lines.map((l) => ({ key: l.sku, amount: l.lineMinor })),
        discount,
      );
      for (const l of lines) l.discountMinor = alloc.get(l.sku) ?? 0n;
    }
    const goodsValue = subtotal - discount;
    if (goodsValue > policy.capMinor) {
      throw Problems.rule(
        'value_exceeds_coverage',
        'The order value is above the insured limit for this delivery method',
      );
    }
    const tax = 0n;
    const delivery = policy.feeMinor;
    const total = subtotal - discount + tax + delivery;
    if (total <= 0n)
      throw Problems.rule(
        'amount_invalid',
        'The payable amount must be positive',
      );
    return {
      editionId,
      lines,
      subtotal,
      discount,
      tax,
      delivery,
      total,
      policy: {
        id: policy.id,
        version: policy.version,
        carrier: policy.carrier,
        zone: policy.zone,
        method: policy.method,
        capMinor: policy.capMinor,
      },
      promotionId,
      policyRef: `${this.cfg.termsVersion}|ship:${policy.id}:v${policy.version}`,
      bound,
    };
  }

  private digest(
    b: AuthenticatedBuyer,
    cartId: string,
    revision: bigint,
    d: DeliveryDto,
    p: Priced,
  ): Buffer {
    return sha256(
      canonicalJson({
        owner: Buffer.from(this.sessions.ownerHash(b)).toString('hex'),
        cartId,
        revision,
        delivery: d,
        policyRef: p.policyRef,
        edition: p.editionId,
        lines: p.lines.map((l) => ({
          sku: l.sku,
          listing: l.listingId,
          qty: l.qty,
          unit: l.unitMinor,
          discount: l.discountMinor,
        })),
        totals: this.totalsJson(p),
        promotion: p.promotionId,
      }),
    );
  }

  private totalsJson(p: Priced) {
    return {
      subtotal: Number(p.subtotal),
      discount: Number(p.discount),
      tax: Number(p.tax),
      delivery: Number(p.delivery),
      total: Number(p.total),
      currency: 'EGP',
    };
  }

  private linesSnapshot(p: Priced) {
    return p.lines.map((l) => ({
      sku: l.sku,
      qty: l.qty,
      unitMinor: l.unitMinor.toString(),
    }));
  }

  private pricingSnapshot(l: PricedLine, p: Priced) {
    return {
      sku: l.sku,
      title: l.title,
      mode: l.price.mode,
      karat: l.karat,
      weightMg: l.weightMg,
      metalMinor: l.price.metalMinor?.toString() ?? null,
      makingMinor: l.price.makingMinor?.toString() ?? null,
      extraMinor: l.price.extraMinor?.toString() ?? null,
      rateId: l.price.rateId ?? null,
      rateAsOf: l.price.asOf?.toISOString() ?? null,
      unitMinor: l.unitMinor.toString(),
      discountMinor: l.discountMinor.toString(),
      policyRef: p.policyRef,
      promotionId: p.promotionId,
    };
  }

  private newRef() {
    const bytes = randomBytes(8);
    return `LJ-${[...bytes].map((x) => REF_ALPHABET[x % REF_ALPHABET.length]).join('')}`;
  }
}
