import { TAGS } from '../src/common/swagger.js';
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

type Op = {
  tags?: string[];
  parameters?: { name: string }[];
  summary?: string;
};

describe('API docs', () => {
  it('puts every operation in exactly one known group and documents CSRF on guarded writes', async () => {
    const doc = (await new Client(t).get('/docs-json')).expect(200).body as {
      paths: Record<string, Record<string, Op & Record<string, unknown>>>;
      tags: { name: string }[];
    };
    expect(doc.tags.map((x) => x.name)).toEqual(Object.values(TAGS));
    const known = new Set<string>(Object.values(TAGS));
    const exempt = [
      '/api/v1/estimates',
      '/api/v1/hooks/payment/{provider}',
      '/api/v1/dev/payments/{merchantRef}',
    ];
    const byTag: Record<string, string[]> = {};
    for (const [path, item] of Object.entries(doc.paths)) {
      for (const [method, op] of Object.entries(item)) {
        expect(op.tags, `${method} ${path}`).toHaveLength(1);
        expect(
          known.has(op.tags![0]),
          `${method} ${path}: ${op.tags![0]}`,
        ).toBe(true);
        (byTag[op.tags![0]] ??= []).push(`${method.toUpperCase()} ${path}`);
        if (method === 'get') continue;
        const hasCsrf = (op.parameters ?? []).some(
          (p) => p.name === 'X-CSRFToken',
        );
        expect(hasCsrf, `${method} ${path}`).toBe(!exempt.includes(path));
      }
    }
    expect(byTag[TAGS.session]).toEqual([
      'GET /api/v1/csrf-token',
      'DELETE /api/v1/session',
    ]);
    expect(byTag[TAGS.customerAuth]).toEqual([
      'POST /api/v1/auth/register',
      'POST /api/v1/auth/register/confirm',
      'POST /api/v1/auth/login',
      'GET /api/v1/me',
      'POST /api/v1/auth/password/forgot',
      'POST /api/v1/auth/password/reset',
      'POST /api/v1/auth/challenges',
      'POST /api/v1/auth/confirm',
    ]);
    expect(byTag[TAGS.staffAuth]).toEqual([
      'POST /api/v1/sessions/otp-requests',
      'POST /api/v1/sessions',
      'GET /api/v1/session',
      'POST /api/v1/session/step-up-otp',
    ]);
  });
});
