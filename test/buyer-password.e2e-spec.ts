import { randomInt, randomUUID } from 'node:crypto';
import { BuyerIdentityService } from '../src/buyer/buyer-identity.service.js';
import {
  Client,
  createTestApp,
  useTestEnvironment,
  type TestApp,
} from './helpers.js';

useTestEnvironment();

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.close();
});

const newEmail = () => `buyer-${randomUUID().slice(0, 8)}@example.com`;
const newPhone = () => `+2010${String(randomInt(0, 1e8)).padStart(8, '0')}`;
const GOOD = 'Lewis2026x';

const buyerByEmail = (email: string) =>
  t.prisma.buyer.findUnique({
    where: { emailHash: t.app.get(BuyerIdentityService).contactHash(email) },
  });

async function startRegistration(
  c: Client,
  body: { phone: string; email: string; password?: string },
) {
  const res = await c.post('/api/v1/auth/register', {
    password: GOOD,
    ...body,
  });
  res.expect(202);
  return res.body.challengeId as string;
}

async function registerAccount(phone = newPhone(), email = newEmail()) {
  const c = new Client(t);
  const challengeId = await startRegistration(c, { phone, email });
  (
    await c.post('/api/v1/auth/register/confirm', {
      challengeId,
      phoneProof: t.sms.lastCode(phone),
      emailProof: t.email.lastCode(email),
    })
  ).expect(200);
  return { c, phone, email };
}

describe('buyer registration (phone + email, both verified)', () => {
  it('requires phone, email and a strong password', async () => {
    const c = new Client(t);
    const cases: [object, string][] = [
      [{ email: newEmail(), password: GOOD }, 'phone'],
      [{ phone: newPhone(), password: GOOD }, 'email'],
      [{ phone: newPhone(), email: newEmail() }, 'password'],
      [{ phone: '01012345678', email: newEmail(), password: GOOD }, 'phone'],
      [{ phone: '+4915112345678', email: newEmail(), password: GOOD }, 'phone'],
      [{ phone: newPhone(), email: 'nope', password: GOOD }, 'email'],
      [
        { phone: newPhone(), email: newEmail(), password: 'lettersonly' },
        'password',
      ],
      [
        { phone: newPhone(), email: newEmail(), password: 'short1' },
        'password',
      ],
    ];
    for (const [body, field] of cases) {
      const res = await c.post('/api/v1/auth/register', body);
      res.expect(422);
      expect(res.body.fields[field], JSON.stringify(body)).toBeDefined();
    }
  });

  it('accepts formatted numbers and sends one SMS code and one email code', async () => {
    const c = new Client(t);
    const email = newEmail();
    const res = await c.post('/api/v1/auth/register', {
      phone: '+20 100 123 4567',
      email,
      password: GOOD,
    });
    res.expect(202);
    expect(res.body).toMatchObject({ accepted: true, expiresInSeconds: 300 });
    expect(t.sms.sent.at(-1)!.to).toBe('+201001234567');
    expect(t.email.sent.at(-1)!.to).toBe(email);
  });

  it('creates the account only after BOTH codes are confirmed', async () => {
    const phone = newPhone();
    const email = newEmail();
    const c = new Client(t);
    const challengeId = await startRegistration(c, { phone, email });
    const phoneProof = t.sms.lastCode(phone);
    const emailProof = t.email.lastCode(email);

    (
      await new Client(t).post('/api/v1/auth/login', {
        login: email,
        password: GOOD,
      })
    ).expect(401);
    for (const bad of [
      { phoneProof, emailProof: phoneProof === '000000' ? '111111' : '000000' },
      { phoneProof: emailProof === '000000' ? '111111' : '000000', emailProof },
    ])
      (
        await c.post('/api/v1/auth/register/confirm', { challengeId, ...bad })
      ).expect(409);
    expect(await buyerByEmail(email)).toBeNull();

    const ok = await c.post('/api/v1/auth/register/confirm', {
      challengeId,
      phoneProof,
      emailProof,
    });
    ok.expect(200);
    expect(ok.body.scope).toBe('buyer');
    const me = (await c.get('/api/v1/me')).expect(200).body;
    expect(me.maskedPhone).toMatch(/^\+20 ••• ••• \d{4}$/);
    expect(me.maskedEmail).toMatch(/\*\*\*@example\.com$/);

    (
      await c.post('/api/v1/auth/register/confirm', {
        challengeId,
        phoneProof,
        emailProof,
      })
    ).expect(409);
  });

  it('locks the challenge after 5 wrong tries', async () => {
    const phone = newPhone();
    const email = newEmail();
    const c = new Client(t);
    const challengeId = await startRegistration(c, { phone, email });
    const phoneProof = t.sms.lastCode(phone);
    const emailProof = t.email.lastCode(email);
    const wrong = emailProof === '999999' ? '999998' : '999999';
    for (let i = 0; i < 5; i++)
      (
        await c.post('/api/v1/auth/register/confirm', {
          challengeId,
          phoneProof,
          emailProof: wrong,
        })
      ).expect(409);
    (
      await c.post('/api/v1/auth/register/confirm', {
        challengeId,
        phoneProof,
        emailProof,
      })
    ).expect(409);
  });

  it('a new register call voids the previous codes', async () => {
    const phone = newPhone();
    const email = newEmail();
    const c = new Client(t);
    const first = await startRegistration(c, { phone, email });
    const oldProofs = {
      phoneProof: t.sms.lastCode(phone),
      emailProof: t.email.lastCode(email),
    };
    const second = await startRegistration(c, { phone, email });
    (
      await c.post('/api/v1/auth/register/confirm', {
        challengeId: first,
        ...oldProofs,
      })
    ).expect(409);
    (
      await c.post('/api/v1/auth/register/confirm', {
        challengeId: second,
        phoneProof: t.sms.lastCode(phone),
        emailProof: t.email.lastCode(email),
      })
    ).expect(200);
  });

  it('the codes only work on the session that asked for them', async () => {
    const phone = newPhone();
    const email = newEmail();
    const challengeId = await startRegistration(new Client(t), {
      phone,
      email,
    });
    const other = new Client(t);
    await other.get('/api/v1/cart');
    (
      await other.post('/api/v1/auth/register/confirm', {
        challengeId,
        phoneProof: t.sms.lastCode(phone),
        emailProof: t.email.lastCode(email),
      })
    ).expect(401);
  });

  it('answers 202 and sends nothing when the phone or email already has an account', async () => {
    const { phone, email } = await registerAccount();
    const sms = t.sms.sent.length;
    const mails = t.email.sent.length;
    await startRegistration(new Client(t), { phone, email: newEmail() });
    await startRegistration(new Client(t), { phone: newPhone(), email });
    expect(t.sms.sent.length).toBe(sms);
    expect(t.email.sent.length).toBe(mails);
  });
});

describe('buyer sign-in', () => {
  it('signs in with phone or email + password', async () => {
    const { phone, email } = await registerAccount();
    for (const login of [
      phone,
      email.toUpperCase(),
      phone.replace(/^(\+20)(\d{3})/, '$1 $2 '),
    ]) {
      const c = new Client(t);
      (await c.post('/api/v1/auth/login', { login, password: GOOD })).expect(
        200,
      );
      (await c.get('/api/v1/me')).expect(200);
    }
  });

  it('validates the login field', async () => {
    const c = new Client(t);
    (await c.post('/api/v1/auth/login', { password: GOOD })).expect(422);
    (await c.post('/api/v1/auth/login', { login: newEmail() })).expect(422);
    (
      await c.post('/api/v1/auth/login', {
        login: 'not-a-login',
        password: GOOD,
      })
    ).expect(422);
  });

  it('gives the same 401 for a wrong password and an unknown account', async () => {
    const { email } = await registerAccount();
    const wrong = await new Client(t).post('/api/v1/auth/login', {
      login: email,
      password: 'Wrong-pass-1',
    });
    const unknown = await new Client(t).post('/api/v1/auth/login', {
      login: newPhone(),
      password: GOOD,
    });
    wrong.expect(401);
    unknown.expect(401);
    expect(wrong.body.code).toBe(unknown.body.code);
  });

  it('email-code sign-in (N01 signin) never creates an account', async () => {
    const email = newEmail();
    const c = new Client(t);
    const before = t.email.sent.length;
    (
      await c.post('/api/v1/auth/challenges', { email, purpose: 'signin' })
    ).expect(202);
    expect(t.email.sent.length).toBe(before);
    (
      await c.post('/api/v1/auth/confirm', {
        challengeId: randomUUID(),
        proof: '123456',
      })
    ).expect(409);
    expect(await buyerByEmail(email)).toBeNull();
  });

  it('email-code sign-in works for a registered account', async () => {
    const { email } = await registerAccount();
    const c = new Client(t);
    const res = await c.post('/api/v1/auth/challenges', {
      email,
      purpose: 'signin',
    });
    res.expect(202);
    (
      await c.post('/api/v1/auth/confirm', {
        challengeId: res.body.challengeId,
        proof: t.email.lastCode(email),
      })
    ).expect(200);
    (await c.get('/api/v1/me')).expect(200);
  });
});

describe('buyer password reset (SMS to the number on file)', () => {
  it('resets with the SMS code, ends old sessions and emails a notice', async () => {
    const { c: old, phone, email } = await registerAccount();
    const c = new Client(t);
    const res = await c.post('/api/v1/auth/password/forgot', { login: email });
    res.expect(202);
    const proof = t.sms.lastCode(phone);
    (
      await c.post('/api/v1/auth/confirm', {
        challengeId: res.body.challengeId,
        proof,
      })
    ).expect(409);

    const res2 = await c.post('/api/v1/auth/password/forgot', { login: phone });
    res2.expect(202);
    (
      await c.post('/api/v1/auth/password/reset', {
        challengeId: res2.body.challengeId,
        proof: t.sms.lastCode(phone),
        password: 'Fresh-pass-3',
      })
    ).expect(204);
    expect(t.email.sent.at(-1)).toMatchObject({
      to: email,
      subject: expect.stringMatching(/changed/),
    });
    (await old.get('/api/v1/me')).expect(401);
    (
      await new Client(t).post('/api/v1/auth/login', {
        login: phone,
        password: GOOD,
      })
    ).expect(401);
    (
      await new Client(t).post('/api/v1/auth/login', {
        login: phone,
        password: 'Fresh-pass-3',
      })
    ).expect(200);
  });

  it('answers 202 for unknown accounts and sends nothing', async () => {
    const sms = t.sms.sent.length;
    const mails = t.email.sent.length;
    for (const login of [newEmail(), newPhone()])
      (
        await new Client(t).post('/api/v1/auth/password/forgot', { login })
      ).expect(202);
    expect(t.sms.sent.length).toBe(sms);
    expect(t.email.sent.length).toBe(mails);
  });
});

describe('buyer auth CSRF and cookies', () => {
  it('rejects buyer auth writes without a CSRF token or from a foreign origin', async () => {
    const c = new Client(t);
    const body = { login: newPhone(), password: GOOD };
    const noToken = await c.exec(c.rawPost('/api/v1/auth/login').send(body));
    noToken.expect(403);
    expect(noToken.body.code).toBe('csrf_rejected');
    const token = await c.csrf();
    const foreign = await c.exec(
      c
        .rawPost('/api/v1/auth/register')
        .set('X-CSRFToken', token)
        .set('Origin', 'https://evil.example')
        .send({ phone: newPhone(), email: newEmail(), password: GOOD }),
    );
    foreign.expect(403);
    expect(foreign.body.code).toBe('csrf_rejected');
  });

  it('sets a hardened buyer cookie and rotates the CSRF secret on sign-in', async () => {
    const { phone } = await registerAccount();
    const c = new Client(t);
    await c.csrf();
    const res = await c.post('/api/v1/auth/login', {
      login: phone,
      password: GOOD,
    });
    res.expect(200);
    const cookies = res.headers['set-cookie'] as unknown as string[];
    const buyer = cookies.find((x) => x.startsWith('__Host-buyer='))!;
    expect(buyer).toMatch(/HttpOnly/);
    expect(buyer).toMatch(/Secure/);
    expect(buyer).toMatch(/SameSite=Lax/);
    expect(buyer).toMatch(/Path=\//);
    expect(buyer).not.toMatch(/Domain=/i);
    expect(cookies.some((x) => x.startsWith('__Host-csrf='))).toBe(true);
  });
});
