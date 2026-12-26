export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export type TxState =
  'pending' | 'authorized' | 'captured' | 'declined' | 'voided' | 'refunded';

export interface GatewayTx {
  providerTx: string;
  merchantRef: string;
  state: TxState;
  amountMinor: bigint;
  currency: string;
  occurredAt: Date;
  gatewayOrderRef?: string;
}

export interface IntentRequest {
  merchantRef: string;
  amountMinor: bigint;
  currency: 'EGP';
  saleRef: string;
  lines: { name: string; amountMinor: bigint; quantity: number }[];
  billing: {
    fullName: string;
    email: string;
    phone: string;
    street: string;
    city: string;
    country: string;
  };
  notifyUrl: string;
  returnUrl: string;
}

export interface Intent {
  intentRef: string;
  gatewayOrderRef?: string;
  redirectUrl: string;
}

export type WebhookCheck =
  | { ok: false; reason: string }
  | { ok: true; eventKey: string; merchantRef: string; digest: string };

export interface RefundResult {
  state: 'succeeded' | 'pending' | 'failed' | 'unknown';
  providerRef?: string;
}

export class GatewayUnavailableError extends Error {
  override name = 'GatewayUnavailableError';
}

export class GatewayAmbiguousError extends Error {
  override name = 'GatewayAmbiguousError';
}

export interface PaymentGateway {
  readonly provider: string;
  readonly ready: boolean;
  readonly redirectHosts: string[];

  createIntent(req: IntentRequest): Promise<Intent>;

  verifyWebhook(input: {
    rawBody: Buffer;
    query: Record<string, unknown>;
    headers: Record<string, unknown>;
  }): WebhookCheck;

  ack(): { status: number; body: unknown };
  query(
    merchantRef: string,
    hints: { gatewayOrderRef?: string | null; externalRef?: string | null },
  ): Promise<GatewayTx[] | null>;

  refund(req: {
    providerTx: string;
    amountMinor: bigint;
    merchantRef: string;
  }): Promise<RefundResult>;
}
