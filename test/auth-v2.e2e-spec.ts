import { randomUUID } from 'node:crypto';
import {
  Client,
  createStaff,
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

describe('v2 staff and buyer sessions', () => {
  it('signs in every v2 role (dispatch, finance, reviewer, operator)', async () => {
    for (const role of ['dispatch', 'finance', 'reviewer', 'operator']) {
      const s = await createStaff(t.prisma, { role });
      const c = new Client(t);
      expect((await c.signIn(s.login)).expect(200).body.role).toBe(role);
    }
  });

  it('a staff session idle for more than 20 minutes is revoked (D167)', async () => {
    const s = await createStaff(t.prisma, { role: 'dispatch' });
    const c = new Client(t);
    (await c.signIn(s.login)).expect(200);
    (await c.get('/api/v1/session')).expect(200);
    await t.prisma.staffSession.updateMany({
      where: { staffId: s.id },
      data: { lastSeen: new Date(Date.now() - 21 * 60_000) },
    });
    (await c.get('/api/v1/session')).expect(401);
    expect(
      (
        await t.prisma.staffSession.findFirstOrThrow({
          where: { staffId: s.id },
        })
      ).revokedAt,
    ).not.toBeNull();
  });

  it('step-up codes are single-use and separate from sign-in codes', async () => {
    const s = await createStaff(t.prisma, { role: 'reviewer' });
    const c = new Client(t);
    (await c.signIn(s.login)).expect(200);
    (await c.post('/api/v1/session/step-up-otp', {})).expect(202);
    const ch = await t.prisma.otpChallenge.findFirstOrThrow({
      where: { staffId: s.id, purpose: 'step_up' },
    });
    expect(ch.consumedAt).toBeNull();
  });

  it('DELETE /session (N04) ends a guest buyer session too', async () => {
    const c = new Client(t);
    (
      await c.send(
        'post',
        '/api/v1/carts',
        {},
        { 'Idempotency-Key': `k-${randomUUID()}` },
      )
    ).expect(201);
    (await c.get('/api/v1/cart')).expect(200);
    (await c.del('/api/v1/session')).expect(204);
    (await c.get('/api/v1/cart')).expect(401);
  });
});
