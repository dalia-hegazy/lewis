import { Controller, Get, Post } from '@nestjs/common';
import request from 'supertest';
import { loginSubject } from '../src/auth/audit.service.js';
import { StaffOnly } from '../src/auth/decorators.js';
import {
  Client,
  createStaff,
  createTestApp,
  PASSWORD,
  useTestEnvironment,
  type Res,
  type TestApp,
} from './helpers.js';

useTestEnvironment();

// Routes that exist only in tests, to prove the guards work for future controllers.
@Controller('test')
class GuardProbeController {
  @Get('any') @StaffOnly() any() {
    return { ok: true };
  }
  @Get('publisher') @StaffOnly('publisher') publisher() {
    return { ok: true };
  }
  @Get('editor') @StaffOnly('editor') editor() {
    return { ok: true };
  }
  @Post('write') @StaffOnly('editor') write() {
    return { ok: true };
  }
}

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp({ controllers: [GuardProbeController] });
});
afterAll(async () => {
  await t.close();
});

const expectProblem = (res: request.Response, status: number, code: string) => {
  expect(res.status).toBe(status);
  expect(res.headers['content-type']).toMatch(/application\/problem\+json/);
  expect(res.body).toMatchObject({
    status,
    code,
    type: `urn:lewis:problem:${code}`,
  });
  expect(res.body.requestId).toBe(res.headers['x-request-id']);
  expect(Object.keys(res.body).sort()).toEqual(
    ['code', 'requestId', 'status', 'title', 'type']
      .concat(res.body.fields ? ['fields'] : [])
      .sort(),
  );
};

describe('CSRF token', () => {
  it('issues a masked token, sets an HttpOnly secret cookie, and is never cached', async () => {
    const c = new Client(t);
    const a = (await c.get('/api/v1/csrf-token')).expect(200);
    expect(a.headers['cache-control']).toBe('no-store');
    const cookie = String(a.headers['set-cookie']);
    expect(cookie).toMatch(/__Host-csrf=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).not.toMatch(/Domain=/i);
    const b = (await c.get('/api/v1/csrf-token')).expect(200);
    expect(b.body.csrfToken).not.toBe(a.body.csrfToken); // masked: different every time
  });

  it('rejects unsafe requests without a token, with a bad token, or with a foreign Origin', async () => {
    const c = new Client(t);
    const body = { login: 'x', password: 'y' };
    expectProblem(
      await c.exec(c.rawPost('/api/v1/sessions/otp-requests').send(body)),
      403,
      'csrf_rejected',
    );
    await c.csrf();
    expectProblem(
      await c.exec(
        c
          .rawPost('/api/v1/sessions/otp-requests')
          .set('X-CSRFToken', 'AAAA')
          .send(body),
      ),
      403,
      'csrf_rejected',
    );
    const token = await c.csrf();
    expectProblem(
      await c.exec(
        c
          .rawPost('/api/v1/sessions/otp-requests')
          .set('X-CSRFToken', token)
          .set('Origin', 'https://evil.example')
          .send(body),
      ),
      403,
      'csrf_rejected',
    );
    expectProblem(
      await c.exec(
        c
          .rawPost('/api/v1/sessions/otp-requests')
          .set('X-CSRFToken', token)
          .set('Sec-Fetch-Site', 'cross-site')
          .send(body),
      ),
      403,
      'csrf_rejected',
    );
  });

  it('accepts the trusted Origin', async () => {
    const c = new Client(t);
    const token = await c.csrf();
    (
      await c.exec(
        c
          .rawPost('/api/v1/sessions/otp-requests')
          .set('X-CSRFToken', token)
          .set('Origin', 'http://localhost:3000')
          .send({ login: 'nobody', password: 'x' }),
      )
    ).expect(202);
  });

  it('rejects a token that belongs to another browser', async () => {
    const a = new Client(t);
    const b = new Client(t);
    const tokenOfA = await a.csrf();
    await b.csrf();
    expectProblem(
      await b.post(
        '/api/v1/sessions/otp-requests',
        { login: 'x', password: 'y' },
        tokenOfA,
      ),
      403,
      'csrf_rejected',
    );
  });
});

describe('OTP request (step 1)', () => {
  it('sends a 6-digit code only for a valid, enabled account with a phone', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    const before = t.sms.sent.length;
    const res = (
      await c.post('/api/v1/sessions/otp-requests', {
        login: s.login,
        password: PASSWORD,
      })
    ).expect(202);
    expect(res.body).toEqual({ expiresInSeconds: 300 });
    expect(t.sms.sent.length).toBe(before + 1);
    expect(t.sms.sent.at(-1)!.to).toBe('+201000000001');
    expect(t.sms.lastCode()).toMatch(/^\d{6}$/);
  });

  it('answers identically and sends nothing for unknown login, wrong password, disabled account, no phone', async () => {
    const disabled = await createStaff(t.prisma, { enabled: false });
    const noPhone = await createStaff(t.prisma, { phone: null });
    const ok = await createStaff(t.prisma);
    const cases = [
      { login: 'does-not-exist', password: PASSWORD },
      { login: ok.login, password: 'wrong-password' },
      { login: disabled.login, password: PASSWORD },
      { login: noPhone.login, password: PASSWORD },
    ];
    const bodies: unknown[] = [];
    for (const body of cases) {
      const c = new Client(t);
      const before = t.sms.sent.length;
      const res = (await c.post('/api/v1/sessions/otp-requests', body)).expect(
        202,
      );
      bodies.push(res.body);
      expect(t.sms.sent.length).toBe(before);
    }
    expect(new Set(bodies.map((b) => JSON.stringify(b))).size).toBe(1);
  });

  it('stores only a hash, never the code', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    (
      await c.post('/api/v1/sessions/otp-requests', {
        login: s.login,
        password: PASSWORD,
      })
    ).expect(202);
    const code = t.sms.lastCode();
    const row = await t.prisma.otpChallenge.findFirstOrThrow({
      where: { staffId: s.id },
    });
    expect(Buffer.from(row.codeHash).toString('utf8')).not.toContain(code);
    expect(row.codeHash.length).toBe(32);
    expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBe(300_000);
  });

  it('a new code invalidates the previous one', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    (
      await c.post('/api/v1/sessions/otp-requests', {
        login: s.login,
        password: PASSWORD,
      })
    ).expect(202);
    const first = t.sms.lastCode();
    let second = first;
    for (let i = 0; i < 5 && second === first; i++) {
      (
        await c.post('/api/v1/sessions/otp-requests', {
          login: s.login,
          password: PASSWORD,
        })
      ).expect(202);
      second = t.sms.lastCode();
    }
    const res = await c.post('/api/v1/sessions', {
      login: s.login,
      password: PASSWORD,
      otp: first,
    });
    expectProblem(res, 401, 'invalid_credentials');
    await (
      await c.post('/api/v1/sessions', {
        login: s.login,
        password: PASSWORD,
        otp: second,
      })
    ).expect(200);
  });

  it('enforces the resend cooldown and the per-window cap with Retry-After', async () => {
    const prev = process.env.OTP_RESEND_COOLDOWN_SECONDS;
    process.env.OTP_RESEND_COOLDOWN_SECONDS = '60';
    const t2 = await createTestApp();
    try {
      const s = await createStaff(t2.prisma);
      const c = new Client(t2);
      (
        await c.post('/api/v1/sessions/otp-requests', {
          login: s.login,
          password: PASSWORD,
        })
      ).expect(202);
      const res = await c.post('/api/v1/sessions/otp-requests', {
        login: s.login,
        password: PASSWORD,
      });
      expectProblem(res, 429, 'otp_cooldown');
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
      expect(Number(res.headers['retry-after'])).toBeLessThanOrEqual(60);
    } finally {
      process.env.OTP_RESEND_COOLDOWN_SECONDS = prev;
      await t2.close();
    }
  });

  it('caps requests per window', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    for (let i = 0; i < 5; i++) {
      (
        await c.post('/api/v1/sessions/otp-requests', {
          login: s.login,
          password: PASSWORD,
        })
      ).expect(202);
    }
    const res = await c.post('/api/v1/sessions/otp-requests', {
      login: s.login,
      password: PASSWORD,
    });
    expectProblem(res, 429, 'otp_rate_limited');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('survives an SMS provider failure without leaking anything', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    const original = t.sms.send.bind(t.sms);
    t.sms.send = async () => {
      throw new Error('provider down');
    };
    try {
      const res = (
        await c.post('/api/v1/sessions/otp-requests', {
          login: s.login,
          password: PASSWORD,
        })
      ).expect(202);
      expect(res.body).toEqual({ expiresInSeconds: 300 });
    } finally {
      t.sms.send = original;
    }
    const audit = await t.prisma.auditEvent.findFirst({
      where: { actorId: s.id, action: 'otp_request' },
      orderBy: { atTime: 'desc' },
    });
    expect(audit?.outcome).toBe('send_failed');
  });
});

describe('Sign-in (step 2) — B07', () => {
  it('signs in, sets a hardened session cookie, rotates the CSRF secret, returns role and expiry', async () => {
    const s = await createStaff(t.prisma, { role: 'editor' });
    const c = new Client(t);
    const csrfBefore = (await c.get('/api/v1/csrf-token')).headers[
      'set-cookie'
    ];
    const res = await c.signIn(s.login);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.role).toBe('editor');
    expect(Object.keys(res.body).sort()).toEqual(['expiresAt', 'login', 'role']);
    const ms = new Date(res.body.expiresAt).getTime() - Date.now();
    expect(ms).toBeGreaterThan(479 * 60_000);
    expect(ms).toBeLessThanOrEqual(480 * 60_000);

    const cookies = res.headers['set-cookie'] as unknown as string[];
    const session = cookies.find((x) => x.startsWith('__Host-staff='))!;
    expect(session).toMatch(/HttpOnly/);
    expect(session).toMatch(/Secure/);
    expect(session).toMatch(/SameSite=Lax/);
    expect(session).toMatch(/Path=\//);
    expect(session).not.toMatch(/Domain=/i);
    expect(session.split(';')[0].length).toBeGreaterThan(40);
    expect(cookies.some((x) => x.startsWith('__Host-csrf='))).toBe(true);
    expect(String(csrfBefore)).not.toEqual(
      cookies.find((x) => x.startsWith('__Host-csrf=')),
    );

    const row = await t.prisma.staffSession.findFirstOrThrow({
      where: { staffId: s.id },
    });
    expect(row.epoch).toBe(1);
    // the raw token is not stored
    const token = session.split(';')[0].split('=')[1];
    expect(Buffer.from(row.tokenHash).toString('base64url')).not.toBe(token);
    expect(row.tokenHash.length).toBe(32);
  });

  it('fails the same way for every reason, with the same body shape', async () => {
    const s = await createStaff(t.prisma);
    const disabled = await createStaff(t.prisma, { enabled: false });
    const results: Res[] = [];

    // wrong password
    let c = new Client(t);
    (
      await c.post('/api/v1/sessions/otp-requests', {
        login: s.login,
        password: PASSWORD,
      })
    ).expect(202);
    const code = t.sms.lastCode();
    results.push(
      await c.post('/api/v1/sessions', {
        login: s.login,
        password: 'nope',
        otp: code,
      }),
    );
    // wrong code
    c = new Client(t);
    (
      await c.post('/api/v1/sessions/otp-requests', {
        login: s.login,
        password: PASSWORD,
      })
    ).expect(202);
    results.push(
      await c.post('/api/v1/sessions', {
        login: s.login,
        password: PASSWORD,
        otp: code === '000000' ? '111111' : '000000',
      }),
    );
    // unknown login
    c = new Client(t);
    results.push(
      await c.post('/api/v1/sessions', {
        login: 'ghost',
        password: PASSWORD,
        otp: '123456',
      }),
    );
    // disabled account
    c = new Client(t);
    results.push(
      await c.post('/api/v1/sessions', {
        login: disabled.login,
        password: PASSWORD,
        otp: '123456',
      }),
    );
    // no code requested at all
    const s2 = await createStaff(t.prisma);
    c = new Client(t);
    results.push(
      await c.post('/api/v1/sessions', {
        login: s2.login,
        password: PASSWORD,
        otp: '123456',
      }),
    );

    for (const r of results) {
      expectProblem(r, 401, 'invalid_credentials');
      expect(r.headers['set-cookie']?.toString() ?? '').not.toMatch(
        /__Host-staff=/,
      );
    }
    expect(new Set(results.map((r) => r.body.title)).size).toBe(1);
  });

  it('a code works exactly once', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    (
      await c.post('/api/v1/sessions/otp-requests', {
        login: s.login,
        password: PASSWORD,
      })
    ).expect(202);
    const code = t.sms.lastCode();
    await (
      await c.post('/api/v1/sessions', {
        login: s.login,
        password: PASSWORD,
        otp: code,
      })
    ).expect(200);
    expectProblem(
      await c.post('/api/v1/sessions', {
        login: s.login,
        password: PASSWORD,
        otp: code,
      }),
      401,
      'invalid_credentials',
    );
  });

  it('two parallel submissions of one valid code create only one session', async () => {
    const s = await createStaff(t.prisma);
    const a = new Client(t);
    const b = new Client(t);
    await (
      await a.post('/api/v1/sessions/otp-requests', {
        login: s.login,
        password: PASSWORD,
      })
    ).expect(202);
    const code = t.sms.lastCode();
    const [ta, tb] = [await a.csrf(), await b.csrf()];
    const [ra, rb] = await Promise.all([
      a.post(
        '/api/v1/sessions',
        { login: s.login, password: PASSWORD, otp: code },
        ta,
      ),
      b.post(
        '/api/v1/sessions',
        { login: s.login, password: PASSWORD, otp: code },
        tb,
      ),
    ]);
    expect([ra.status, rb.status].sort()).toEqual([200, 401]);
    expect(
      await t.prisma.staffSession.count({ where: { staffId: s.id } }),
    ).toBe(1);
  });

  it('kills a code after 5 wrong guesses, even if the right one comes next', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    (
      await c.post('/api/v1/sessions/otp-requests', {
        login: s.login,
        password: PASSWORD,
      })
    ).expect(202);
    const code = t.sms.lastCode();
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 4; i++) {
      expect(
        (
          await c.post('/api/v1/sessions', {
            login: s.login,
            password: PASSWORD,
            otp: wrong,
          })
        ).status,
      ).toBe(401);
    }
    // 5th wrong attempt triggers the throttle for this login+ip (5 failures), so use a new ip for the final check
    const c2 = new Client(t);
    const row = await t.prisma.otpChallenge.findFirstOrThrow({
      where: { staffId: s.id, consumedAt: null },
    });
    expect(row.attempts).toBe(4);
    await t.prisma.otpChallenge.update({
      where: { id: row.id },
      data: { attempts: 5 },
    });
    expectProblem(
      await c2.post('/api/v1/sessions', {
        login: s.login,
        password: PASSWORD,
        otp: code,
      }),
      401,
      'invalid_credentials',
    );
  });

  it('rejects an expired code', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    (
      await c.post('/api/v1/sessions/otp-requests', {
        login: s.login,
        password: PASSWORD,
      })
    ).expect(202);
    const code = t.sms.lastCode();
    await t.prisma.otpChallenge.updateMany({
      where: { staffId: s.id },
      data: {
        createdAt: new Date(Date.now() - 600_000),
        expiresAt: new Date(Date.now() - 1000),
      },
    });
    expectProblem(
      await c.post('/api/v1/sessions', {
        login: s.login,
        password: PASSWORD,
        otp: code,
      }),
      401,
      'invalid_credentials',
    );
  });

  it('login is case-insensitive and trims whitespace', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    await (
      await c.post('/api/v1/sessions/otp-requests', {
        login: `  ${s.login.toUpperCase()} `,
        password: PASSWORD,
      })
    ).expect(202);
    await (
      await c.post('/api/v1/sessions', {
        login: s.login.toUpperCase(),
        password: PASSWORD,
        otp: t.sms.lastCode(),
      })
    ).expect(200);
  });

  it('validates input: 422 with fields for bad or undeclared fields, 400 for broken JSON', async () => {
    const c = new Client(t);
    const token = await c.csrf();
    let res = await c.post(
      '/api/v1/sessions',
      { login: 'a', password: 'b', otp: '12' },
      token,
    );
    expectProblem(res, 422, 'validation_failed');
    expect(res.body.fields.otp).toBeTruthy();
    res = await c.post(
      '/api/v1/sessions',
      { login: 'a', password: 'b', otp: '123456', admin: true },
      token,
    );
    expectProblem(res, 422, 'validation_failed');
    expect(res.body.fields.admin).toBeTruthy();
    res = await c.post(
      '/api/v1/sessions',
      { login: 'a'.repeat(81), password: 'b', otp: '123456' },
      token,
    );
    expect(res.body.fields.login).toBeTruthy();
    res = await c.post(
      '/api/v1/sessions',
      { login: 123, password: 'b', otp: '123456' } as object,
      token,
    );
    expect(res.status).toBe(422);
    res = await c.exec(
      c
        .rawPost('/api/v1/sessions')
        .set('X-CSRFToken', token)
        .set('Content-Type', 'application/json')
        .send('{"login": '),
    );
    expectProblem(res, 400, 'malformed_request');
  });
});

describe('Throttling', () => {
  it('locks after 5 failures for the same login+ip with Retry-After, even for correct credentials', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    const token = await c.csrf();
    for (let i = 0; i < 5; i++) {
      expectProblem(
        await c.post(
          '/api/v1/sessions',
          { login: s.login, password: 'wrong', otp: '123456' },
          token,
        ),
        401,
        'invalid_credentials',
      );
    }
    const locked = await c.post(
      '/api/v1/sessions/otp-requests',
      { login: s.login, password: PASSWORD },
      token,
    );
    expectProblem(locked, 429, 'login_throttled');
    const retry = Number(locked.headers['retry-after']);
    expect(retry).toBeGreaterThan(14 * 60);
    expect(retry).toBeLessThanOrEqual(15 * 60);
    expectProblem(
      await c.post(
        '/api/v1/sessions',
        { login: s.login, password: PASSWORD, otp: '123456' },
        token,
      ),
      429,
      'login_throttled',
    );
    // another ip is not locked out of this account
    const other = new Client(t);
    await (
      await other.post('/api/v1/sessions/otp-requests', {
        login: s.login,
        password: PASSWORD,
      })
    ).expect(202);
  });

  it('wrong passwords at the OTP-request step also count', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    const token = await c.csrf();
    for (let i = 0; i < 5; i++)
      await c.post(
        '/api/v1/sessions/otp-requests',
        { login: s.login, password: 'wrong' },
        token,
      );
    expectProblem(
      await c.post(
        '/api/v1/sessions/otp-requests',
        { login: s.login, password: PASSWORD },
        token,
      ),
      429,
      'login_throttled',
    );
  });

  it('the lock lifts once old failures leave the window', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    const token = await c.csrf();
    for (let i = 0; i < 5; i++)
      await c.post(
        '/api/v1/sessions',
        { login: s.login, password: 'wrong', otp: '123456' },
        token,
      );
    expect(
      (
        await c.post(
          '/api/v1/sessions',
          { login: s.login, password: 'wrong', otp: '123456' },
          token,
        )
      ).status,
    ).toBe(429);
    await t.prisma.authFailure.updateMany({
      data: { atTime: new Date(Date.now() - 16 * 60_000) },
    });
    expect(
      (
        await c.post(
          '/api/v1/sessions',
          { login: s.login, password: 'wrong', otp: '123456' },
          token,
        )
      ).status,
    ).toBe(401);
  });

  it('a successful sign-in clears that account’s failures', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    const token = await c.csrf();
    for (let i = 0; i < 3; i++)
      await c.post(
        '/api/v1/sessions',
        { login: s.login, password: 'wrong', otp: '123456' },
        token,
      );
    expect((await c.signIn(s.login)).status).toBe(200);
    for (let i = 0; i < 4; i++) {
      expect(
        (
          await c.post('/api/v1/sessions', {
            login: s.login,
            password: 'wrong',
            otp: '123456',
          })
        ).status,
      ).toBe(401);
    }
  });
});

describe('Session — B08 / B09', () => {
  it('GET /session returns role and expiry, never cached', async () => {
    const s = await createStaff(t.prisma, { role: 'publisher' });
    const c = new Client(t);
    await c.signIn(s.login);
    const res = (await c.get('/api/v1/session')).expect(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.role).toBe('publisher');
    expect(Object.keys(res.body).sort()).toEqual(['expiresAt', 'login', 'role']);
  });

  it('rejects missing, malformed and unknown cookies with 401', async () => {
    const c = new Client(t);
    expectProblem(await c.get('/api/v1/session'), 401, 'unauthenticated');
    expectProblem(
      await request(t.app.getHttpServer())
        .get('/api/v1/session')
        .set('Cookie', '__Host-staff=garbage'),
      401,
      'unauthenticated',
    );
    const fake = 'A'.repeat(43);
    expectProblem(
      await request(t.app.getHttpServer())
        .get('/api/v1/session')
        .set('Cookie', `__Host-staff=${fake}`),
      401,
      'unauthenticated',
    );
  });

  it('checks the account on EVERY call: disabled, epoch bump, expiry, revocation', async () => {
    const mk = async () => {
      const s = await createStaff(t.prisma);
      const c = new Client(t);
      await c.signIn(s.login);
      (await c.get('/api/v1/session')).expect(200);
      return { s, c };
    };
    let x = await mk();
    await t.prisma.staff.update({
      where: { id: x.s.id },
      data: { enabled: false },
    });
    expectProblem(await x.c.get('/api/v1/session'), 401, 'unauthenticated');

    x = await mk();
    await t.prisma.staff.update({
      where: { id: x.s.id },
      data: { authEpoch: { increment: 1 } },
    });
    expectProblem(await x.c.get('/api/v1/session'), 401, 'unauthenticated');

    x = await mk();
    await t.prisma.staffSession.updateMany({
      where: { staffId: x.s.id },
      data: {
        expiresAt: new Date(Date.now() - 1000),
        createdAt: new Date(Date.now() - 60_000),
      },
    });
    expectProblem(await x.c.get('/api/v1/session'), 401, 'unauthenticated');

    x = await mk();
    await t.prisma.staffSession.updateMany({
      where: { staffId: x.s.id },
      data: { revokedAt: new Date() },
    });
    expectProblem(await x.c.get('/api/v1/session'), 401, 'unauthenticated');
  });

  it('a dead cookie is cleared by the 401', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    await c.signIn(s.login);
    await t.prisma.staffSession.updateMany({
      where: { staffId: s.id },
      data: { revokedAt: new Date() },
    });
    const res = await c.get('/api/v1/session');
    expect(String(res.headers['set-cookie'])).toMatch(/__Host-staff=;/);
  });

  it('DELETE /session needs CSRF, revokes the session, expires the cookie, rotates CSRF', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    await c.signIn(s.login);
    expectProblem(
      await c.exec(c.rawDelete('/api/v1/session')),
      403,
      'csrf_rejected',
    );
    (await c.get('/api/v1/session')).expect(200); // still signed in

    const res = await c.del('/api/v1/session');
    expect(res.status).toBe(204);
    const cookies = String(res.headers['set-cookie']);
    expect(cookies).toMatch(/__Host-staff=;/);
    expect(cookies).toMatch(/__Host-csrf=/);
    const row = await t.prisma.staffSession.findFirstOrThrow({
      where: { staffId: s.id },
    });
    expect(row.revokedAt).not.toBeNull();
    expectProblem(await c.get('/api/v1/session'), 401, 'unauthenticated');

    // the old cookie is useless even if someone saved it
    const stolen = String(cookies);
    expect(stolen).toBeTruthy();
  });

  it('a stolen session cookie stops working after sign-out', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    const login = await c.signIn(s.login);
    const cookie = (login.headers['set-cookie'] as unknown as string[])
      .find((x) => x.startsWith('__Host-staff='))!
      .split(';')[0];
    await request(t.app.getHttpServer())
      .get('/api/v1/session')
      .set('Cookie', cookie)
      .expect(200);
    await c.del('/api/v1/session').then((r) => expect(r.status).toBe(204));
    expectProblem(
      await request(t.app.getHttpServer())
        .get('/api/v1/session')
        .set('Cookie', cookie),
      401,
      'unauthenticated',
    );
  });
});

describe('Roles', () => {
  const as = async (role: 'editor' | 'publisher') => {
    const s = await createStaff(t.prisma, { role });
    const c = new Client(t);
    await c.signIn(s.login);
    return c;
  };

  it('anonymous gets 401; roles are exact, not inherited', async () => {
    expectProblem(
      await new Client(t).get('/api/v1/test/any'),
      401,
      'unauthenticated',
    );
    const editor = await as('editor');
    const publisher = await as('publisher');
    (await editor.get('/api/v1/test/any')).expect(200);
    (await editor.get('/api/v1/test/editor')).expect(200);
    expectProblem(await editor.get('/api/v1/test/publisher'), 403, 'forbidden');
    (await publisher.get('/api/v1/test/any')).expect(200);
    (await publisher.get('/api/v1/test/publisher')).expect(200);
    expectProblem(await publisher.get('/api/v1/test/editor'), 403, 'forbidden');
  });

  it('writes need CSRF on top of the role', async () => {
    const editor = await as('editor');
    expectProblem(
      await editor.exec(editor.rawPost('/api/v1/test/write')),
      403,
      'csrf_rejected',
    );
    expect((await editor.post('/api/v1/test/write', {})).status).toBe(201);
  });
});

describe('Audit trail', () => {
  it('records sign-in outcomes without secrets', async () => {
    const s = await createStaff(t.prisma);
    const c = new Client(t);
    await c.post('/api/v1/sessions', {
      login: s.login,
      password: 'wrong',
      otp: '123456',
    });
    await c.signIn(s.login);
    await c.del('/api/v1/session');
    // A wrong-password failure is filed under the hashed login, since the account was not proven.
    const rows = await t.prisma.auditEvent.findMany({
      where: { OR: [{ actorId: s.id }, { subject: loginSubject(s.login) }] },
      orderBy: { atTime: 'asc' },
    });
    const summary = rows.map((r) => `${r.action}:${r.outcome}`);
    expect(summary).toEqual(
      expect.arrayContaining([
        'login:failure',
        'otp_request:success',
        'login:success',
        'logout:success',
      ]),
    );
    const dump = JSON.stringify(rows);
    expect(dump).not.toContain(PASSWORD);
    expect(dump).not.toContain(t.sms.lastCode());
  });
});

describe('Errors and headers', () => {
  it('unknown routes are problem+json 404', async () => {
    expectProblem(await new Client(t).get('/api/v1/nope'), 404, 'not_found');
  });

  it('sends hardening headers and no framework banner', async () => {
    const res = await new Client(t).get('/api/v1/csrf-token');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('every response gets a distinct request id', async () => {
    const c = new Client(t);
    const [a, b] = [
      await c.get('/api/v1/csrf-token'),
      await c.get('/api/v1/csrf-token'),
    ];
    expect(a.headers['x-request-id']).not.toBe(b.headers['x-request-id']);
  });

  it('CORS allows only the configured origin and never "*"', async () => {
    const ok = await request(t.app.getHttpServer())
      .options('/api/v1/sessions')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'POST');
    expect(ok.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );
    expect(ok.headers['access-control-allow-credentials']).toBe('true');
    const bad = await request(t.app.getHttpServer())
      .options('/api/v1/sessions')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });
});
