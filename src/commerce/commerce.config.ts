export const COMMERCE_CONFIG = Symbol('COMMERCE_CONFIG');

export interface CommerceConfig {
  production: boolean;
  checkoutEnabled: boolean;
  taxMode: 'zero_test' | 'none';
  termsVersion: string;
  quoteTtlMs: number;
  paymentWindowMs: number;
  guestCartMs: number;
  orderAccessMs: number;
  guestSessionIdleMs: number;
  buyerSessionIdleMs: number;
  buyerSessionAbsoluteMs: number;
  maxOrderMinor: bigint | null;
  paymentProvider: string;
  paymentReturnUrl: string;
}

const minutes = (env: NodeJS.ProcessEnv, k: string, def: number) =>
  Number(env[k] ?? def) * 60_000;

export function loadCommerceConfig(
  env: NodeJS.ProcessEnv = process.env,
): CommerceConfig {
  const production = env.NODE_ENV === 'production';
  const taxMode = (env.TAX_MODE ??
    (production ? 'none' : 'zero_test')) as CommerceConfig['taxMode'];
  if (!['zero_test', 'none'].includes(taxMode))
    throw new Error('TAX_MODE must be zero_test or none');
  if (production && taxMode === 'zero_test')
    throw new Error('TAX_MODE=zero_test is development-only');
  const paymentProvider = (env.PAYMENT_PROVIDER ?? 'mock').trim();
  if (production && paymentProvider === 'mock')
    throw new Error('PAYMENT_PROVIDER=mock is development-only');
  const base = (
    env.PUBLIC_BASE_URL ?? `http://localhost:${env.PORT ?? 3000}`
  ).replace(/\/$/, '');
  return {
    production,
    checkoutEnabled:
      (env.CHECKOUT_ENABLED ?? (production ? 'false' : 'true')) === 'true',
    taxMode,
    termsVersion: env.CHECKOUT_TERMS_VERSION ?? 'terms-dev-2026-12',
    quoteTtlMs: Number(env.QUOTE_TTL_SECONDS ?? 600) * 1000,
    paymentWindowMs: minutes(env, 'PAYMENT_WINDOW_MINUTES', 15),
    guestCartMs: minutes(env, 'GUEST_CART_DAYS', 7) * 24 * 60,
    orderAccessMs: minutes(env, 'ORDER_ACCESS_DAYS', 90) * 24 * 60,
    guestSessionIdleMs: minutes(env, 'GUEST_CART_DAYS', 7) * 24 * 60,
    buyerSessionIdleMs: minutes(env, 'BUYER_SESSION_IDLE_MINUTES', 30),
    buyerSessionAbsoluteMs:
      minutes(env, 'BUYER_SESSION_ABSOLUTE_HOURS', 24) * 60,
    maxOrderMinor: env.MAX_ORDER_MINOR ? BigInt(env.MAX_ORDER_MINOR) : null,
    paymentProvider,
    paymentReturnUrl:
      env.PAYMENT_RETURN_URL ?? `${base}/checkout/return?order={orderId}`,
  };
}
