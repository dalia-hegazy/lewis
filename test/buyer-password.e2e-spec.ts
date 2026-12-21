import { randomUUID } from 'node:crypto';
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
const GOOD = 'Lewis2026x';

async function registerAccount(email: string, password = GOOD) {
  const c = new Client(t);
  const res = await c.post('/api/v1/auth/register', { email, password });
  res.expect(202);
  (
    await c.post('/api/v1/auth/confirm', {
      challengeId: res.body.challengeId,
      proof: t.email.lastCode(email),
    })
  ).expect(200);
  return c;
}

describe('buyer password accounts', () => {
  it('register requires both email and password', async () => {
    const c = new Client(t);
    const noEmail = await c.post('/api/v1/auth/register', { password: GOOD });
    noEmail.expect(422);
    expect(noEmail.body.fields.email).toBeDefined();
    const noPassword = await c.post('/api/v1/auth/register', {
      email: newEmail(),
    });
    noPassword.expect(422);
    (await c.post('/api/v1/auth/register', { email: '', password: '' })).expect(
      422,
    );
    (
      await c.post('/api/v1/auth/register', {
        email: 'not-an-email',
        password: GOOD,
      })
    ).expect(422);
  });

  it('register rejects weak passwords', async () => {
    const c = new Client(t);
    for (const password of ['short1', 'lettersonly', '12345678'])
      (
        await c.post('/api/v1/auth/register', { email: newEmail(), password })
      ).expect(422);
  });

  it('login requires both email and password', async () => {
    const c = new Client(t);
    (await c.post('/api/v1/auth/login', { password: GOOD })).expect(422);
    (await c.post('/api/v1/auth/login', { email: newEmail() })).expect(422);
    (
      await c.post('/api/v1/auth/login', { email: newEmail(), password: '' })
    ).expect(422);
  });

  it('creates the account only after the emailed code is confirmed', async () => {
    const email = newEmail();
    const c = new Client(t);
    (await c.post('/api/v1/auth/register', { email, password: GOOD })).expect(
      202,
    );
    (
      await new Client(t).post('/api/v1/auth/login', { email, password: GOOD })
    ).expect(401);
    const signedIn = await registerAccount(email);
    (await signedIn.get('/api/v1/me')).expect(200);
    const again = new Client(t);
    (await again.post('/api/v1/auth/login', { email, password: GOOD })).expect(
      200,
    );
    (await again.get('/api/v1/me')).expect(200);
  });

  it('wrong password gets the same 401 as an unknown email', async () => {
    const email = newEmail();
    await registerAccount(email);
    const c = new Client(t);
    const wrong = await c.post('/api/v1/auth/login', {
      email,
      password: 'Wrong-pass-1',
    });
    wrong.expect(401);
    const unknown = await c.post('/api/v1/auth/login', {
      email: newEmail(),
      password: GOOD,
    });
    unknown.expect(401);
    expect(wrong.body.code).toBe(unknown.body.code);
  });

  it('registering an existing account answers 202 without sending a code', async () => {
    const email = newEmail();
    await registerAccount(email);
    const before = t.email.sent.length;
    (
      await new Client(t).post('/api/v1/auth/register', {
        email,
        password: 'Another-pass-2',
      })
    ).expect(202);
    expect(t.email.sent.length).toBe(before);
  });

  it('resets the password with the emailed code and ends old sessions', async () => {
    const email = newEmail();
    const old = await registerAccount(email);
    const c = new Client(t);
    const res = await c.post('/api/v1/auth/password/forgot', { email });
    res.expect(202);
    const proof = t.email.lastCode(email);
    (
      await c.post('/api/v1/auth/confirm', {
        challengeId: res.body.challengeId,
        proof,
      })
    ).expect(409);
    const res2 = await c.post('/api/v1/auth/password/forgot', { email });
    res2.expect(202);
    (
      await c.post('/api/v1/auth/password/reset', {
        challengeId: res2.body.challengeId,
        proof: t.email.lastCode(email),
        password: 'Fresh-pass-3',
      })
    ).expect(204);
    (await old.get('/api/v1/me')).expect(401);
    (
      await new Client(t).post('/api/v1/auth/login', { email, password: GOOD })
    ).expect(401);
    (
      await new Client(t).post('/api/v1/auth/login', {
        email,
        password: 'Fresh-pass-3',
      })
    ).expect(200);
  });

  it('forgot answers 202 for unknown emails and sends nothing', async () => {
    const before = t.email.sent.length;
    (
      await new Client(t).post('/api/v1/auth/password/forgot', {
        email: newEmail(),
      })
    ).expect(202);
    expect(t.email.sent.length).toBe(before);
  });
});
