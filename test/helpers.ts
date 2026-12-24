import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { SMS_SENDER, type SmsSender } from '../src/auth/sms/sms-sender.js';
import {
  EMAIL_SENDER,
  type EmailSender,
  type OutgoingEmail,
} from '../src/platform/messaging/email-sender.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** Safety: these tests write to the database, so they only run against a DB named *test*. */
export function useTestEnvironment() {
  // Vitest does not load .env into process.env by itself. Existing variables are not overridden.
  try {
    process.loadEnvFile('.env');
  } catch {
    /* no .env file: rely on the real environment */
  }
  const url = process.env.TEST_DATABASE_URL;
  if (!url)
    throw new Error(
      'Set TEST_DATABASE_URL to a dedicated test database (its name must contain "test").',
    );
  if (!/\/[^/?]*test[^/?]*(\?|$)/i.test(url)) {
    throw new Error(
      'Refusing to run: TEST_DATABASE_URL must point to a database whose name contains "test".',
    );
  }
  process.env.DATABASE_URL = url;
  process.env.NODE_ENV = 'test';
  process.env.AUTH_SECRET = 'test-secret-test-secret-test-secret-123456';
  process.env.SMS_PROVIDER = 'console';
  process.env.AUTH_INSECURE_DEV_COOKIES = 'false';
  process.env.ALLOWED_ORIGINS = 'http://localhost:3000';
  process.env.TRUST_PROXY = '1'; // lets each test pick its own client IP via X-Forwarded-For
  process.env.OTP_RESEND_COOLDOWN_SECONDS = '0';
  process.env.RATE_LIMITS_DISABLED = 'true';
  process.env.PAYMENT_PROVIDER = 'mock';
  process.env.GOLD_FEED_PROVIDER = 'mock';
  process.env.WORKERS_IN_PROCESS = 'false';
  process.env.CHECKOUT_ENABLED = 'true';
  process.env.TAX_MODE = 'zero_test';
  // The tests assume the documented defaults, so ignore any tuning from your .env.
  for (const k of [
    'SESSION_TTL_MINUTES',
    'OTP_TTL_SECONDS',
    'OTP_MAX_ATTEMPTS',
    'OTP_MAX_REQUESTS_PER_WINDOW',
    'THROTTLE_WINDOW_MINUTES',
    'LOGIN_MAX_FAILURES',
    'LOGIN_IP_MAX_FAILURES',
  ])
    delete process.env[k];
}

export class FakeSms implements SmsSender {
  sent: { to: string; message: string }[] = [];
  async send(to: string, message: string) {
    this.sent.push({ to, message });
  }
  lastCode(to?: string): string {
    const sms = [...this.sent].reverse().find((x) => !to || x.to === to);
    const m = sms?.message.match(/\b(\d{6})\b/);
    if (!m) throw new Error('No SMS code was sent');
    return m[1];
  }
}

export class FakeEmail implements EmailSender {
  sent: OutgoingEmail[] = [];
  async send(mail: OutgoingEmail) {
    this.sent.push(mail);
    return { providerRef: `fake-${this.sent.length}` };
  }
  lastCode(to?: string): string {
    const mail = [...this.sent].reverse().find((m) => !to || m.to === to);
    const m = mail?.text.match(/\b(\d{6})\b/);
    if (!m) throw new Error('No email code was sent');
    return m[1];
  }
}

export interface TestApp {
  app: INestApplication;
  prisma: PrismaService;
  sms: FakeSms;
  email: FakeEmail;
  close(): Promise<void>;
}

export async function createTestApp(
  extra: { controllers?: any[] } = {},
): Promise<TestApp> {
  const sms = new FakeSms();
  const email = new FakeEmail();
  const mod = await Test.createTestingModule({
    imports: [AppModule],
    controllers: extra.controllers ?? [],
  })
    .overrideProvider(SMS_SENDER)
    .useValue(sms)
    .overrideProvider(EMAIL_SENDER)
    .useValue(email)
    .compile();
  const app = mod.createNestApplication<NestExpressApplication>({
    rawBody: true,
  });
  configureApp(app);
  await app.init();
  return {
    app,
    prisma: app.get(PrismaService),
    sms,
    email,
    close: () => app.close(),
  };
}

export const PASSWORD = 'Correct-Horse-Battery-9';

export async function createStaff(
  prisma: PrismaService,
  over: Partial<{
    role: string;
    enabled: boolean;
    phone: string | null;
    authEpoch: number;
  }> = {},
) {
  const login = `t-${randomUUID().slice(0, 12)}`;
  const staff = await prisma.staff.create({
    data: {
      login,
      passwordHash: await argon2.hash(PASSWORD),
      role: over.role ?? 'publisher',
      enabled: over.enabled ?? true,
      phone: over.phone === undefined ? '+201000000001' : over.phone,
      authEpoch: over.authEpoch ?? 1,
    },
  });
  return { ...staff, login };
}

let ipCounter = 1;
export const uniqueIp = () =>
  `10.${(ipCounter >> 8) & 255}.${ipCounter & 255}.${(ipCounter++ % 250) + 1}`;

export type Res = request.Response & { expect(status: number): Res };
const withExpect = (res: request.Response): Res => {
  const r = res as Res;
  r.expect = (status: number) => {
    if (res.status !== status) {
      throw new Error(
        `expected ${status}, got ${res.status}: ${JSON.stringify(res.body)}`,
      );
    }
    return r;
  };
  return r;
};

/**
 * A browser-like client with its own cookie jar and client IP.
 * The jar sends cookies even over plain http (supertest's agent would drop Secure cookies),
 * so the tests can run with the exact production cookie settings.
 */
export class Client {
  readonly ip = uniqueIp();
  private jar = new Map<string, string>();
  constructor(readonly t: TestApp) {}

  private cookieHeader() {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  private absorb(res: request.Response) {
    const list = (res.headers['set-cookie'] ?? []) as unknown as string[];
    for (const line of list) {
      const [pair, ...attrs] = line.split(';').map((x) => x.trim());
      const eq = pair.indexOf('=');
      const name = pair.slice(0, eq);
      const value = pair.slice(eq + 1);
      const maxAge = attrs.find((a) => /^max-age=/i.test(a));
      const expires = attrs.find((a) => /^expires=/i.test(a));
      const dead =
        value === '' ||
        (maxAge && Number(maxAge.split('=')[1]) <= 0) ||
        (expires && new Date(expires.split('=')[1]).getTime() <= Date.now());
      if (dead) this.jar.delete(name);
      else this.jar.set(name, value);
    }
  }
  private prep(r: request.Test) {
    const cookie = this.cookieHeader();
    r.set('X-Forwarded-For', this.ip);
    if (cookie) r.set('Cookie', cookie);
    return r;
  }
  private async run(r: request.Test): Promise<Res> {
    const res = await r;
    this.absorb(res);
    return withExpect(res);
  }
  server() {
    return this.t.app.getHttpServer();
  }
  /** Raw request builders for tests that need to set odd headers. Send them through exec(). */
  rawPost(path: string) {
    return this.prep(request(this.server()).post(path));
  }
  rawDelete(path: string) {
    return this.prep(request(this.server()).delete(path));
  }
  exec(r: request.Test) {
    return this.run(r);
  }

  get(path: string) {
    return this.run(this.prep(request(this.server()).get(path)));
  }
  async csrf(): Promise<string> {
    const res = await this.get('/api/v1/csrf-token');
    res.expect(200);
    return res.body.csrfToken as string;
  }
  async post(path: string, body: object, token?: string) {
    const t = token ?? (await this.csrf());
    return this.run(
      this.prep(request(this.server()).post(path))
        .set('X-CSRFToken', t)
        .send(body),
    );
  }
  /** Any verb with extra headers (If-Match, Idempotency-Key). CSRF is added for unsafe verbs. */
  async send(
    method: 'post' | 'put' | 'delete' | 'get',
    path: string,
    body?: object,
    headers: Record<string, string> = {},
  ) {
    const token = method !== 'get' ? await this.csrf() : undefined; // before prep(): it sets the cookie
    let r = this.prep(request(this.server())[method](path));
    if (token) r = r.set('X-CSRFToken', token);
    for (const [k, v] of Object.entries(headers)) r = r.set(k, v);
    return this.run(body ? r.send(body) : r);
  }
  async del(path: string, token?: string) {
    const t = token ?? (await this.csrf());
    return this.run(
      this.prep(request(this.server()).delete(path)).set('X-CSRFToken', t),
    );
  }
  /** Full happy path: password -> SMS -> code -> session. */
  async signIn(login: string, password = PASSWORD) {
    (
      await this.post('/api/v1/sessions/otp-requests', { login, password })
    ).expect(202);
    const code = this.t.sms.lastCode();
    return this.post('/api/v1/sessions', { login, password, otp: code });
  }
}
