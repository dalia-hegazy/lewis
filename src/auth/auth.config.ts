export const AUTH_CONFIG = Symbol('AUTH_CONFIG');

export interface AuthConfig {
  production: boolean;
  secret: string;
  sessionTtlMs: number;
  sessionIdleMs: number;
  otpTtlMs: number;
  otpMaxAttempts: number;
  otpResendCooldownMs: number;
  otpMaxRequests: number;
  throttleWindowMs: number;
  loginMaxFailures: number;
  ipMaxFailures: number;
  smsProvider: string;
  insecureDevCookies: boolean;
  allowedOrigins: string[];
  sessionCookie: string;
  buyerCookie: string;
  csrfCookie: string;
}

function int(
  env: NodeJS.ProcessEnv,
  key: string,
  def: number,
  min: number,
  max: number,
): number {
  const raw = env[key];
  if (raw === undefined || raw === '') return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(
      `${key} must be an integer between ${min} and ${max} (got "${raw}")`,
    );
  }
  return n;
}

export function loadAuthConfig(
  env: NodeJS.ProcessEnv = process.env,
): AuthConfig {
  const production = env.NODE_ENV === 'production';

  const secret = env.AUTH_SECRET ?? '';
  if (secret.length < 32 || secret.startsWith('change-me')) {
    throw new Error(
      'AUTH_SECRET is missing, too short (min 32 chars) or still the placeholder. ' +
        "Generate one: node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\"",
    );
  }

  const smsProvider = (env.SMS_PROVIDER ?? 'console').trim();
  const insecureDevCookies = env.AUTH_INSECURE_DEV_COOKIES === 'true';
  const port = env.PORT ?? '3000';
  const originsRaw = (env.ALLOWED_ORIGINS ?? '').trim();

  if (production) {
    if (smsProvider === 'console') {
      throw new Error(
        'SMS_PROVIDER=console is development-only. Configure a real SMS provider.',
      );
    }
    if (insecureDevCookies) {
      throw new Error(
        'AUTH_INSECURE_DEV_COOKIES must not be enabled in production.',
      );
    }
    if (!originsRaw) {
      throw new Error(
        'ALLOWED_ORIGINS must be set in production (comma-separated https origins).',
      );
    }
  }

  const allowedOrigins = (originsRaw || `http://localhost:${port}`)
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  for (const o of allowedOrigins) {
    try {
      const u = new URL(o);
      if (u.origin !== o) throw new Error();
    } catch {
      throw new Error(
        `ALLOWED_ORIGINS entry "${o}" is not a plain origin like https://example.com`,
      );
    }
  }

  return {
    production,
    secret,
    sessionTtlMs:
      int(env, 'SESSION_TTL_MINUTES', 480, 5, 60 * 24 * 14) * 60_000,
    sessionIdleMs: int(env, 'SESSION_IDLE_MINUTES', 20, 2, 60 * 24) * 60_000,
    otpTtlMs: int(env, 'OTP_TTL_SECONDS', 300, 60, 900) * 1000,
    otpMaxAttempts: int(env, 'OTP_MAX_ATTEMPTS', 5, 1, 10),
    otpResendCooldownMs:
      int(env, 'OTP_RESEND_COOLDOWN_SECONDS', 60, 0, 600) * 1000,
    otpMaxRequests: int(env, 'OTP_MAX_REQUESTS_PER_WINDOW', 5, 1, 50),
    throttleWindowMs: int(env, 'THROTTLE_WINDOW_MINUTES', 15, 1, 240) * 60_000,
    loginMaxFailures: int(env, 'LOGIN_MAX_FAILURES', 5, 1, 100),
    ipMaxFailures: int(env, 'LOGIN_IP_MAX_FAILURES', 20, 1, 1000),
    smsProvider,
    insecureDevCookies,
    allowedOrigins,
    sessionCookie: insecureDevCookies ? 'staff' : '__Host-staff',
    buyerCookie: insecureDevCookies ? 'buyer' : '__Host-buyer',
    csrfCookie: insecureDevCookies ? 'csrf' : '__Host-csrf',
  };
}
