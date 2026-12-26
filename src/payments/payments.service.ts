import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../auth/audit.service.js';
import { Problems } from '../common/problem.js';
import type { AuthenticatedBuyer } from '../common/request-context.js';
import {
  COMMERCE_CONFIG,
  type CommerceConfig,
} from '../commerce/commerce.config.js';
import {
  SaleEffects,
  type LockedSale,
} from '../commerce/sale-effects.service.js';
import { OrderAccess } from '../commerce/order-access.service.js';
import { CipherService } from '../platform/cipher.service.js';
import { Clock } from '../platform/clock.service.js';
import { IdempotencyService } from '../platform/idempotency.service.js';
import { JobRunner, type Tx } from '../platform/jobs/job-runner.service.js';
import {
  PLATFORM_CONFIG,
  type PlatformConfig,
} from '../platform/platform.config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  GatewayAmbiguousError,
  PAYMENT_GATEWAY,
  type GatewayTx,
  type PaymentGateway,
} from './gateway.js';

const UNRESOLVED = ['created', 'pending', 'unknown', 'authorized'];
const CHECK_DELAYS_MS = [30_000, 120_000, 300_000];

@Injectable()
export class PaymentsService implements OnModuleInit {
  private readonly logger = new Logger('Payments');

  constructor(
    private readonly prisma: PrismaService,
    private readonly effects: SaleEffects,
    private readonly access: OrderAccess,
    private readonly cipher: CipherService,
    private readonly clock: Clock,
    private readonly idem: IdempotencyService,
    private readonly jobs: JobRunner,
    private readonly audit: AuditService,
    @Inject(PAYMENT_GATEWAY) readonly gateway: PaymentGateway,
    @Inject(COMMERCE_CONFIG) private readonly cfg: CommerceConfig,
    @Inject(PLATFORM_CONFIG) private readonly platform: PlatformConfig,
  ) {}

  onModuleInit() {
    this.jobs.register('payment_verify', (job) => this.verify(job.resourceId));
    this.jobs.every({
      name: 'payment-poll',
      everyMs: 30_000,
      run: () => this.pollPending(),
    });
    this.jobs.every({
      name: 'sale-expiry',
      everyMs: 30_000,
      run: () => this.sweepExpired(),
    });
  }

  async startAttempt(
    b: AuthenticatedBuyer,
    saleId: string,
    key: string,
    requestId: string,
  ) {
    await this.access.assertOwner(b, saleId);
    if (!this.gateway.ready)
      throw Problems.unavailable(
        'PAYMENT_UNAVAILABLE',
        'Online payment is not available right now',
      );

    const reg = await this.prisma.$transaction(async (tx) =>
      this.idem.run(
        tx,
        `buyer:${b.ownerRef}`,
        'X08',
        key,
        { saleId },
        async () => {
          const sale = await this.effects.lockSale(tx, saleId);
          const now = this.clock.now();
          if (sale.state !== 'awaiting')
            throw Problems.conflict(
              'order_not_payable',
              'This order cannot be paid',
            );
          if (sale.expiresAt <= now)
            throw Problems.conflict(
              'price_window_closed',
              'The price commitment expired',
            );
          const holds = await tx.hold.count({
            where: { line: { saleId }, state: 'active' },
          });
          const lines = await tx.saleLine.count({ where: { saleId } });
          if (holds !== lines)
            throw Problems.conflict(
              'reservation_lost',
              'The reservation is no longer valid',
            );
          const open = await tx.attempt.findFirst({
            where: { saleId, state: { in: UNRESOLVED } },
          });
          if (open)
            throw Problems.conflict(
              'payment_in_progress',
              'A payment for this order is still being checked',
            );
          const n = await tx.attempt.count({ where: { saleId } });
          const attempt = await tx.attempt.create({
            data: {
              saleId,
              provider: this.gateway.provider,
              merchantRef: `${sale.ref}-${n + 1}`,
              state: 'created',
              amount: sale.total,
              currency: sale.currency,
            },
          });
          await this.audit.recordTx(tx, {
            actorId: null,
            action: 'payment_attempt',
            subject: `sale:${saleId}`,
            outcome: 'created',
            requestId,
          });
          return { resourceId: attempt.id, statusCode: 202 };
        },
      ),
    );
    const attemptId = reg.resourceId!;
    const attempt = await this.prisma.attempt.findUniqueOrThrow({
      where: { id: attemptId },
      include: { sale: { include: { lines: { include: { piece: true } } } } },
    });

    if (attempt.state !== 'created' || attempt.intentRef)
      return this.intentView(attempt);

    const buyer = this.cipher.open<{
      email: string;
      phone: string;
      billing: {
        fullName: string;
        street: string;
        city: string;
        country: string;
      };
    }>(attempt.sale.buyerCipher, `sale-buyer:${attempt.saleId}`);
    try {
      const intent = await this.gateway.createIntent({
        merchantRef: attempt.merchantRef,
        amountMinor: attempt.amount,
        currency: 'EGP',
        saleRef: attempt.sale.ref,
        lines: [
          {
            name: `Lewis Jewelry order ${attempt.sale.ref}`,
            amountMinor: attempt.amount,
            quantity: 1,
          },
        ],
        billing: {
          fullName: buyer.billing.fullName,
          email: buyer.email,
          phone: buyer.phone,
          street: buyer.billing.street,
          city: buyer.billing.city,
          country: buyer.billing.country,
        },
        notifyUrl: `${this.platform.publicBaseUrl}/api/v1/hooks/payment/${this.gateway.provider}`,
        returnUrl: this.cfg.paymentReturnUrl.replace(
          '{orderId}',
          attempt.saleId,
        ),
      });
      const host = new URL(intent.redirectUrl).host;
      if (
        !this.gateway.redirectHosts.includes(host) ||
        !/^https?:$/.test(new URL(intent.redirectUrl).protocol)
      ) {
        throw new GatewayAmbiguousError('Redirect destination not allowlisted');
      }
      const updated = await this.prisma.attempt.update({
        where: { id: attempt.id },
        data: {
          state: 'pending',
          intentRef: intent.intentRef,
          gatewayOrderRef: intent.gatewayOrderRef ?? null,
          handoffCipher: this.cipher.seal(
            { url: intent.redirectUrl },
            `handoff:${attempt.id}`,
          ),
          updatedAt: this.clock.now(),
        },
      });
      return this.intentView(updated);
    } catch (e) {
      const ambiguous = e instanceof GatewayAmbiguousError;
      this.logger.warn(
        `Intent creation ${ambiguous ? 'ambiguous' : 'failed'} for ${attempt.merchantRef}: ${e instanceof Error ? e.message : String(e)}`,
      );
      await this.prisma.$transaction(async (tx) => {
        await tx.attempt.update({
          where: { id: attempt.id },
          data: {
            state: ambiguous ? 'unknown' : 'declined',
            updatedAt: this.clock.now(),
          },
        });
        if (ambiguous)
          await this.jobs.enqueue(
            tx,
            'payment_verify',
            `verify:${attempt.id}:create`,
            attempt.id,
            new Date(Date.now() + CHECK_DELAYS_MS[0]),
          );
      });
      throw Problems.unavailable(
        'PAYMENT_UNAVAILABLE',
        ambiguous
          ? 'Checking payment. Do not pay again.'
          : 'The payment page could not be opened',
      );
    }
  }

  private intentView(a: {
    id: string;
    state: string;
    handoffCipher: Uint8Array | null;
  }) {
    const redirect =
      a.handoffCipher && a.state === 'pending'
        ? this.cipher.open<{ url: string }>(a.handoffCipher, `handoff:${a.id}`)
            .url
        : undefined;
    return {
      attemptId: a.id,
      state: a.state,
      ...(redirect ? { redirectUrl: redirect } : {}),
    };
  }

  async receiveWebhook(
    provider: string,
    rawBody: Buffer | undefined,
    query: Record<string, unknown>,
    headers: Record<string, unknown>,
    requestId: string,
  ) {
    if (provider !== this.gateway.provider) throw Problems.notFound();
    if (!rawBody || rawBody.length === 0) throw Problems.malformed();
    if (rawBody.length > 64 * 1024)
      throw Problems.malformed('payload_too_large', 'Payload too large');
    const check = this.gateway.verifyWebhook({ rawBody, query, headers });
    if (!check.ok) {
      await this.audit.record({
        actorId: null,
        action: 'payment_hook',
        subject: `provider:${provider}`,
        outcome: `rejected_${check.reason}`.slice(0, 40),
        requestId,
      });
      throw Problems.unauthenticated();
    }
    await this.prisma.$transaction(async (tx) => {
      const attempt = await tx.attempt.findUnique({
        where: { merchantRef: check.merchantRef },
      });
      const ins = await tx.$queryRaw<{ id: string }[]>`
        INSERT INTO receipt (provider, event_key, attempt_id, merchant_ref, digest, state)
        VALUES (${provider}, ${check.eventKey}, ${attempt?.id ?? null}::uuid, ${check.merchantRef}, ${check.digest}, ${attempt ? 'received' : 'review'})
        ON CONFLICT (provider, event_key) DO NOTHING RETURNING id`;
      if (!ins[0]) return; // duplicate: acknowledge without repeating effects
      if (attempt)
        await this.jobs.enqueue(
          tx,
          'payment_verify',
          `verify:receipt:${ins[0].id}`,
          attempt.id,
        );
      else
        this.logger.error(
          `ALERT: signed payment event for unknown reference ${check.merchantRef}; receipt held for review`,
        );
    });
    return this.gateway.ack();
  }

  async simulate(
    merchantRef: string,
    outcome: 'captured' | 'declined' | 'pending',
    requestId: string,
  ) {
    const mock = this.gateway as unknown as {
      complete?: (
        r: string,
        o: string,
      ) => { rawBody: Buffer; signature: string } | null;
    };
    if (this.gateway.provider !== 'mock' || !mock.complete)
      throw Problems.notFound();
    const attempt = await this.prisma.attempt.findUnique({
      where: { merchantRef },
    });
    if (!attempt) throw Problems.notFound();
    const signed = mock.complete(merchantRef, outcome);
    if (!signed) throw Problems.notFound();
    await this.receiveWebhook(
      'mock',
      signed.rawBody,
      {},
      { 'x-mock-signature': signed.signature },
      requestId,
    );
    return {
      returnUrl: this.cfg.paymentReturnUrl.replace('{orderId}', attempt.saleId),
    };
  }

  
  async verify(attemptId: string): Promise<void | { retryAt: Date }> {
    const attempt = await this.prisma.attempt.findUnique({
      where: { id: attemptId },
    });
    if (!attempt) return;
    const txs = await this.gateway.query(attempt.merchantRef, {
      gatewayOrderRef: attempt.gatewayOrderRef,
      externalRef: attempt.externalRef,
    });
    const requestId = randomUUID();

    if (txs === null) {
      const checks = attempt.checks + 1;
      await this.prisma.$transaction(async (tx) => {
        const sale = await this.effects.lockSale(tx, attempt.saleId);
        await tx.attempt.update({
          where: { id: attempt.id },
          data: {
            checks,
            state: UNRESOLVED.includes(attempt.state)
              ? 'unknown'
              : attempt.state,
            updatedAt: this.clock.now(),
          },
        });
        if (
          checks > CHECK_DELAYS_MS.length &&
          (sale.state === 'awaiting' || sale.state === 'expired')
        ) {
          await this.effects.toReview(
            tx,
            sale,
            'payment_status_unknown',
            requestId,
          );
        }
      });
      if (checks <= CHECK_DELAYS_MS.length)
        return { retryAt: new Date(Date.now() + CHECK_DELAYS_MS[checks - 1]) };
      return;
    }

    const mine = txs.filter((t) => t.merchantRef === attempt.merchantRef);
    const captures = mine.filter((t) => t.state === 'captured');
    const inFlight = mine.some(
      (t) => t.state === 'pending' || t.state === 'authorized',
    );

    const after = await this.prisma.$transaction(async (tx) => {
      const sale = await this.effects.lockSale(tx, attempt.saleId);
      const a = (
        await tx.$queryRaw<{ state: string; checks: number }[]>`
        SELECT state, checks FROM attempt WHERE id = ${attempt.id}::uuid FOR UPDATE`
      )[0];
      const now = this.clock.now();
      for (const c of captures)
        await this.applyCapture(tx, sale, attempt.id, c, requestId);
      let state = captures.length ? 'captured' : a.state;
      if (captures.length === 0 && UNRESOLVED.includes(a.state)) {
        if (mine.length > 0 && !inFlight) {
          state = 'declined'; // terminal decline: the order may retry while its hold is valid
        } else if (
          mine.length === 0 &&
          (a.state !== 'pending' || sale.expiresAt <= now)
        ) {
          // Provider confirms no transaction: never sent, or the hosted session was abandoned.
          state = 'voided';
        }
        await tx.attempt.update({
          where: { id: attempt.id },
          data: {
            state,
            checks: { increment: state === a.state ? 1 : 0 },
            updatedAt: now,
          },
        });
      }
      await tx.receipt.updateMany({
        where: { attemptId: attempt.id, state: 'received' },
        data: { state: 'applied' },
      });
      return { state, checks: a.checks + 1, sale };
    });

    if (!UNRESOLVED.includes(after.state)) return;
    if (after.checks <= CHECK_DELAYS_MS.length)
      return {
        retryAt: new Date(Date.now() + CHECK_DELAYS_MS[after.checks - 1]),
      };
    if (
      after.sale.state === 'awaiting' &&
      after.sale.expiresAt > this.clock.now()
    ) {
      return { retryAt: new Date(after.sale.expiresAt.getTime() + 5_000) };
    }
    await this.prisma.$transaction(async (tx) => {
      const sale = await this.effects.lockSale(tx, attempt.saleId);
      if (sale.state === 'awaiting' || sale.state === 'expired')
        await this.effects.toReview(
          tx,
          sale,
          'payment_pending_overdue',
          requestId,
        );
    });
  }

  private async applyCapture(
    tx: Tx,
    sale: LockedSale,
    attemptId: string,
    c: GatewayTx,
    requestId: string,
  ) {
    if (c.currency !== 'EGP' || c.amountMinor <= 0n) {
      this.logger.error(
        `ALERT: capture ${c.providerTx} in unexpected currency/amount on sale ${sale.id}`,
      );
      await this.effects.toReview(tx, sale, 'currency_mismatch', requestId);
      return;
    }
    const inserted = await tx.$queryRaw<{ id: string }[]>`
      INSERT INTO gateway_event (attempt_id, provider_tx, kind, phase, amount, currency, provider_at, evidence_ref)
      VALUES (${attemptId}::uuid, ${c.providerTx}, 'capture', 'final', ${c.amountMinor}, 'EGP',
              ${c.occurredAt}, ${`status-query:${this.gateway.provider}`})
      ON CONFLICT (attempt_id, provider_tx, kind, phase) DO NOTHING RETURNING id`;
    if (!inserted[0]) return; // already applied: duplicate notice is a safe no-op

    const otherCaptures = await tx.gatewayEvent.count({
      where: {
        attempt: { saleId: sale.id },
        kind: 'capture',
        NOT: { providerTx: c.providerTx },
      },
    });
    await tx.attempt.update({
      where: { id: attemptId },
      data: {
        state: 'captured',
        externalRef: c.providerTx,
        gatewayOrderRef: c.gatewayOrderRef ?? undefined,
        updatedAt: this.clock.now(),
      },
    });

    const now = this.clock.now();
    const exact = c.amountMinor === sale.total && c.currency === sale.currency;
    let reason: string | null = null;
    if (otherCaptures > 0) reason = 'second_capture';
    else if (!exact) reason = 'amount_mismatch';
    else if (sale.state !== 'awaiting')
      reason = sale.state === 'review' ? null : 'late_capture';
    else if (
      c.occurredAt.getTime() > sale.expiresAt.getTime() + 60_000 &&
      now > sale.expiresAt
    )
      reason = 'capture_after_window';

    if (reason) {
      this.logger.error(
        `ALERT: payment exception ${reason} on sale ${sale.id}`,
      );
      await this.effects.toReview(tx, sale, reason, requestId);
      return;
    }
    if (sale.state === 'review') return; // independent reconciliation decides
    try {
      await this.effects.confirm(tx, sale, requestId);
    } catch (e) {
      if (e instanceof Error && e.message === 'reservation_lost') {
        await this.effects.toReview(tx, sale, 'reservation_lost', requestId);
        return;
      }
      throw e;
    }
  }

  async pollPending() {
    const cutoff = new Date(this.clock.now().getTime() - CHECK_DELAYS_MS[0]);
    const due = await this.prisma.attempt.findMany({
      where: {
        state: { in: ['pending', 'unknown', 'created'] },
        updatedAt: { lt: cutoff },
        checks: { lte: CHECK_DELAYS_MS.length },
      },
      take: 20,
      orderBy: { updatedAt: 'asc' },
    });
    for (const a of due) {
      await this.prisma.$transaction((tx) =>
        this.jobs.enqueue(
          tx,
          'payment_verify',
          `verify:${a.id}:poll:${a.checks}`,
          a.id,
        ),
      );
    }
  }

  async sweepExpired() {
    const now = this.clock.now();
    const ids = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM sale WHERE state = 'awaiting' AND expires_at < ${now} ORDER BY expires_at LIMIT 20`;
    for (const { id } of ids) {
      await this.prisma.$transaction(async (tx) => {
        const sale = await this.effects.lockSale(tx, id);
        if (sale.state !== 'awaiting' || sale.expiresAt >= now) return;
        const open = await tx.attempt.findFirst({
          where: { saleId: id, state: { in: UNRESOLVED } },
        });
        if (open) {
          if (open.checks > CHECK_DELAYS_MS.length)
            await this.effects.toReview(
              tx,
              sale,
              'payment_status_unknown',
              randomUUID(),
            );
          else
            await this.jobs.enqueue(
              tx,
              'payment_verify',
              `verify:${open.id}:expiry:${open.checks}`,
              open.id,
            );
          return;
        }
        await this.effects.expire(tx, sale, randomUUID());
      });
    }
  }
}
