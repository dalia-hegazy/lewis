import { Logger } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { sha256hex } from '../platform/platform.config.js';
import {
  GatewayAmbiguousError,
  GatewayUnavailableError,
  type GatewayTx,
  type Intent,
  type IntentRequest,
  type PaymentGateway,
  type RefundResult,
  type TxState,
  type WebhookCheck,
} from './gateway.js';

export interface PaymobConfig {
  baseUrl: string;
  secretKey: string;
  publicKey: string;
  apiKey: string;
  hmacSecret: string;
  integrationIds: number[];
  timeoutMs: number;
}

const HMAC_FIELDS = [
  'amount_cents',
  'created_at',
  'currency',
  'error_occured',
  'has_parent_transaction',
  'id',
  'integration_id',
  'is_3d_secure',
  'is_auth',
  'is_capture',
  'is_refunded',
  'is_standalone_payment',
  'is_voided',
  'order.id',
  'owner',
  'pending',
  'source_data.pan',
  'source_data.sub_type',
  'source_data.type',
  'success',
] as const;

type Obj = Record<string, unknown>;

export class PaymobGateway implements PaymentGateway {
  readonly provider = 'paymob';
  readonly ready: boolean;
  readonly redirectHosts: string[];
  private readonly logger = new Logger('Paymob');
  private authToken?: { token: string; until: number };

  constructor(private readonly cfg: PaymobConfig) {
    this.ready = Boolean(
      cfg.secretKey &&
      cfg.publicKey &&
      cfg.apiKey &&
      cfg.hmacSecret &&
      cfg.integrationIds.length,
    );
    this.redirectHosts = [new URL(cfg.baseUrl).host];
    if (!this.ready)
      this.logger.warn(
        'Paymob credentials incomplete: payments are disabled (X08 → 503).',
      );
  }

  async createIntent(req: IntentRequest): Promise<Intent> {
    if (!this.ready) throw new GatewayUnavailableError('Paymob not configured');
    const [first, ...rest] = req.billing.fullName.trim().split(/\s+/);
    const body = {
      amount: Number(req.amountMinor),
      currency: req.currency,
      payment_methods: this.cfg.integrationIds,
      items: req.lines.map((l) => ({
        name: l.name.slice(0, 50),
        amount: Number(l.amountMinor),
        quantity: l.quantity,
      })),
      billing_data: {
        first_name: first || 'NA',
        last_name: rest.join(' ') || 'NA',
        email: req.billing.email,
        phone_number: req.billing.phone,
        street: req.billing.street,
        city: req.billing.city,
        country: req.billing.country,
        apartment: 'NA',
        floor: 'NA',
        building: 'NA',
        state: 'NA',
      },
      special_reference: req.merchantRef,
      notification_url: req.notifyUrl,
      redirection_url: req.returnUrl,
    };
    const res = await this.call(
      'POST',
      '/v1/intention/',
      body,
      { Authorization: `Token ${this.cfg.secretKey}` },
      true,
    );
    const j = res as {
      id?: string;
      client_secret?: string;
      intention_order_id?: number | string;
    };
    if (!j.id || !j.client_secret)
      throw new GatewayAmbiguousError(
        'Intention response missing id or client_secret',
      );
    return {
      intentRef: String(j.id),
      gatewayOrderRef:
        j.intention_order_id !== undefined
          ? String(j.intention_order_id)
          : undefined,
      redirectUrl: `${this.cfg.baseUrl}/unifiedcheckout/?publicKey=${encodeURIComponent(this.cfg.publicKey)}&clientSecret=${encodeURIComponent(j.client_secret)}`,
    };
  }

  verifyWebhook({
    rawBody,
    query,
  }: {
    rawBody: Buffer;
    query: Obj;
  }): WebhookCheck {
    if (!this.ready) return { ok: false, reason: 'not_configured' };
    let payload: Obj;
    try {
      payload = JSON.parse(rawBody.toString('utf8')) as Obj;
    } catch {
      return { ok: false, reason: 'unparseable' };
    }
    const obj = payload.obj as Obj | undefined;
    const sent = (query.hmac ?? payload.hmac) as unknown;
    if (payload.type !== 'TRANSACTION' || !obj)
      return { ok: false, reason: 'unsupported_type' };
    if (typeof sent !== 'string' || !/^[0-9a-f]{128}$/i.test(sent))
      return { ok: false, reason: 'missing_signature' };
    const concatenated = HMAC_FIELDS.map((f) => stringify(dig(obj, f))).join(
      '',
    );
    const expected = createHmac('sha512', this.cfg.hmacSecret)
      .update(concatenated)
      .digest();
    if (!timingSafeEqual(expected, Buffer.from(sent, 'hex')))
      return { ok: false, reason: 'bad_signature' };
    const order = (obj.order ?? {}) as Obj;
    const merchantRef = stringify(
      order.merchant_order_id ?? obj.special_reference,
    );
    if (!merchantRef) return { ok: false, reason: 'missing_reference' };
    const phase = obj.pending ? 'pending' : obj.success ? 'final' : 'failed';
    return {
      ok: true,
      eventKey: `${stringify(obj.id)}:${phase}:${obj.is_voided ? 'v' : ''}${obj.is_refunded ? 'r' : ''}`,
      merchantRef,
      digest: sha256hex(rawBody),
    };
  }

  ack() {
    return { status: 200, body: { received: true } };
  }

  async query(merchantRef: string): Promise<GatewayTx[] | null> {
    if (!this.ready) return null;
    try {
      const token = await this.token();
      const r = await this.call(
        'POST',
        '/api/ecommerce/orders/transaction_inquiry',
        { merchant_order_id: merchantRef },
        { Authorization: `Bearer ${token}` },
        false,
        true,
      );
      if (r === NOT_FOUND) return [];
      const list = Array.isArray(r) ? r : [r];
      return (list as Obj[])
        .filter((t) => t && t.id !== undefined)
        .map((t) => this.normalize(t, merchantRef));
    } catch (e) {
      this.logger.warn(
        `Status query failed for ${merchantRef}: ${e instanceof Error ? e.message : e}`,
      );
      return null;
    }
  }

  async refund(req: {
    providerTx: string;
    amountMinor: bigint;
  }): Promise<RefundResult> {
    try {
      const r = (await this.call(
        'POST',
        '/api/acceptance/void_refund/refund',
        {
          transaction_id: req.providerTx,
          amount_cents: Number(req.amountMinor),
        },
        { Authorization: `Token ${this.cfg.secretKey}` },
        false,
      )) as Obj;
      if (r.pending) return { state: 'pending', providerRef: stringify(r.id) };
      return {
        state: r.success ? 'succeeded' : 'failed',
        providerRef: r.id ? stringify(r.id) : undefined,
      };
    } catch (e) {
      return {
        state: e instanceof GatewayAmbiguousError ? 'unknown' : 'failed',
      };
    }
  }

  private normalize(t: Obj, merchantRef: string): GatewayTx {
    let state: TxState;
    if (t.is_voided) state = 'voided';
    else if (t.is_refunded) state = 'refunded';
    else if (t.pending) state = 'pending';
    else if (!t.success) state = 'declined';
    else if (t.is_auth && !t.is_capture) state = 'authorized';
    else state = 'captured';
    const order = (t.order ?? {}) as Obj;
    return {
      providerTx: stringify(t.id),
      merchantRef: stringify(order.merchant_order_id) || merchantRef,
      state,
      amountMinor: BigInt(Number(t.amount_cents ?? 0)),
      currency: stringify(t.currency),
      occurredAt: t.created_at ? new Date(stringify(t.created_at)) : new Date(),
      gatewayOrderRef:
        typeof order.id === 'number' || typeof order.id === 'string'
          ? String(order.id)
          : undefined,
    };
  }

  private async token(): Promise<string> {
    if (this.authToken && this.authToken.until > Date.now())
      return this.authToken.token;
    const r = (await this.call(
      'POST',
      '/api/auth/tokens',
      { api_key: this.cfg.apiKey },
      {},
      false,
    )) as Obj;
    if (typeof r.token !== 'string')
      throw new GatewayUnavailableError('No auth token');
    this.authToken = { token: r.token, until: Date.now() + 50 * 60_000 };
    return r.token;
  }

  private async call(
    method: string,
    path: string,
    body: unknown,
    headers: Record<string, string>,
    creating: boolean,
    notFoundOk = false,
  ): Promise<unknown> {
    let res: Response;
    try {
      res = await fetch(`${this.cfg.baseUrl}${path}`, {
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(this.cfg.timeoutMs),
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...headers,
        },
        body: JSON.stringify(body),
      });
    } catch (e) {
      throw creating
        ? new GatewayAmbiguousError(String(e))
        : new GatewayUnavailableError(String(e));
    }
    if (notFoundOk && res.status === 404) return NOT_FOUND;
    if (res.status >= 500)
      throw creating
        ? new GatewayAmbiguousError(`HTTP ${res.status}`)
        : new GatewayUnavailableError(`HTTP ${res.status}`);
    if (!res.ok) throw new GatewayUnavailableError(`HTTP ${res.status}`);
    return res.json();
  }
}

const NOT_FOUND = Symbol('not_found');

function dig(o: Obj, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (v, k) => (v && typeof v === 'object' ? (v as Obj)[k] : undefined),
      o,
    );
}

function stringify(v: unknown): string {
  if (v === undefined || v === null) return '';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number' || typeof v === 'string' || typeof v === 'bigint')
    return String(v);
  return JSON.stringify(v);
}

export function loadPaymobConfig(
  env: NodeJS.ProcessEnv = process.env,
): PaymobConfig {
  return {
    baseUrl: (env.PAYMOB_BASE_URL ?? 'https://accept.paymob.com').replace(
      /\/$/,
      '',
    ),
    secretKey: env.PAYMOB_SECRET_KEY ?? '',
    publicKey: env.PAYMOB_PUBLIC_KEY ?? '',
    apiKey: env.PAYMOB_API_KEY ?? '',
    hmacSecret: env.PAYMOB_HMAC_SECRET ?? '',
    integrationIds: (env.PAYMOB_INTEGRATION_IDS ?? '')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0),
    timeoutMs: Number(env.PAYMOB_TIMEOUT_MS ?? 10_000),
  };
}
