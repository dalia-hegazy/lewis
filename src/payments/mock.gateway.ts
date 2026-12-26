import { createHmac, timingSafeEqual } from 'node:crypto';
import { canonicalJson } from '../platform/canonical-json.js';
import { sha256hex } from '../platform/platform.config.js';
import type {
  GatewayTx,
  Intent,
  IntentRequest,
  PaymentGateway,
  RefundResult,
  WebhookCheck,
} from './gateway.js';

interface MockTx {
  merchantRef: string;
  amountMinor: bigint;
  txs: GatewayTx[];
}

export class MockGateway implements PaymentGateway {
  readonly provider = 'mock';
  readonly ready = true;
  readonly redirectHosts: string[];
  private readonly store = new Map<string, MockTx>();
  queryOutage = false;
  private seq = 0;

  constructor(
    private readonly baseUrl: string,
    private readonly secret: string,
  ) {
    this.redirectHosts = [new URL(baseUrl).host];
  }

  async createIntent(req: IntentRequest): Promise<Intent> {
    this.store.set(req.merchantRef, {
      merchantRef: req.merchantRef,
      amountMinor: req.amountMinor,
      txs: [],
    });
    return {
      intentRef: `mock_pi_${req.merchantRef}`,
      gatewayOrderRef: `mock_order_${req.merchantRef}`,
      redirectUrl: `${this.baseUrl}/api/v1/dev/payments/${encodeURIComponent(req.merchantRef)}`,
    };
  }

  complete(
    merchantRef: string,
    outcome: 'captured' | 'declined' | 'pending',
    amountMinor?: bigint,
  ) {
    const t = this.store.get(merchantRef);
    if (!t) return null;
    const tx: GatewayTx = {
      providerTx: `mock_tx_${++this.seq}_${Date.now()}`,
      merchantRef,
      state: outcome,
      amountMinor: amountMinor ?? t.amountMinor,
      currency: 'EGP',
      occurredAt: new Date(),
      gatewayOrderRef: `mock_order_${merchantRef}`,
    };
    t.txs.push(tx);
    const body = Buffer.from(
      canonicalJson({
        type: 'TRANSACTION',
        providerTx: tx.providerTx,
        merchantRef,
        state: outcome,
      }),
    );
    return { rawBody: body, signature: this.sign(body) };
  }

  sign(body: Buffer) {
    return createHmac('sha256', this.secret).update(body).digest('hex');
  }

  verifyWebhook({
    rawBody,
    headers,
  }: {
    rawBody: Buffer;
    headers: Record<string, unknown>;
  }): WebhookCheck {
    const sig = headers['x-mock-signature'];
    if (typeof sig !== 'string' || !/^[0-9a-f]{64}$/.test(sig))
      return { ok: false, reason: 'missing_signature' };
    const expected = Buffer.from(this.sign(rawBody), 'hex');
    if (!timingSafeEqual(expected, Buffer.from(sig, 'hex')))
      return { ok: false, reason: 'bad_signature' };
    let parsed: { providerTx?: string; merchantRef?: string; state?: string };
    try {
      parsed = JSON.parse(rawBody.toString('utf8'));
    } catch {
      return { ok: false, reason: 'unparseable' };
    }
    if (!parsed.providerTx || !parsed.merchantRef)
      return { ok: false, reason: 'missing_fields' };
    return {
      ok: true,
      eventKey: `${parsed.providerTx}:${parsed.state}`,
      merchantRef: parsed.merchantRef,
      digest: sha256hex(rawBody),
    };
  }

  ack() {
    return { status: 200, body: { received: true } };
  }

  async query(merchantRef: string): Promise<GatewayTx[] | null> {
    if (this.queryOutage) return null;
    return this.store.get(merchantRef)?.txs.map((t) => ({ ...t })) ?? [];
  }

  async refund(req: {
    providerTx: string;
    amountMinor: bigint;
    merchantRef: string;
  }): Promise<RefundResult> {
    return {
      state: 'succeeded',
      providerRef: `mock_refund_${req.merchantRef}`,
    };
  }
}
