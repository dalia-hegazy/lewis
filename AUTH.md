# Staff authentication (B07 / B08 / B09 + SMS OTP)

Tested here with a real PostgreSQL: 36 end-to-end tests, plus the Swagger page driven in a real browser.

## 1. Install

    npm i argon2 cookie-parser helmet class-validator class-transformer @nestjs/swagger
    npm i -D @types/cookie-parser

Copy the files into your project (same paths). Things to merge by hand if you changed them:
- `src/app.module.ts`: only adds `AuthModule` (and expects your `src/prisma/prisma.module.ts`).
- `src/main.ts`: now calls `configureApp(app)` from `src/app.setup.ts`.
- `prisma/schema.prisma`: adds the `phone` column and two models. Replaces yours.
- **Delete `test/app.e2e-spec.ts`**: it boots the app without the new setup and would fail.

The auth code imports `PrismaService` from `src/prisma/prisma.service.js`. If yours lives elsewhere, fix that one import
in `audit.service.ts`, `auth.service.ts` and `throttle.service.ts`.

## 2. Database

    npx prisma migrate deploy      # applies 0003_auth_otp
    npx prisma generate

Add the phone to your seed (`src/prisma/seed.ts`):

    const phone = process.env.SEED_ADMIN_PHONE ?? '';
    if (!/^\+[1-9][0-9]{7,14}$/.test(phone)) throw new Error('SEED_ADMIN_PHONE must be E.164, e.g. +201000000000');
    // in the upsert:  update: { phone },   create: { ...existing fields, phone }

Then `npx prisma db seed` again (re-running is safe).

## 3. Environment

Copy the new keys from `.env.example` into your `.env`. Required: `AUTH_SECRET` (32+ chars; the app refuses to start without it).
Generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`

## 4. Try it in Swagger

    npm run start:dev      # open http://localhost:3001/docs

1. `POST /sessions/otp-requests` with `{ "login": "admin", "password": "<your seed password>" }` -> 202.
2. Read the code from the server log (line starting `[DevSMS]`).
3. `POST /sessions` with login, password and `otp` -> 200 `{ login, role, expiresAt }`.
4. `GET /session` -> 200. `DELETE /session` -> 204. `GET /session` -> 401.

The /docs page fetches and sends the CSRF token for you. From Postman/Bruno/your frontend you must do it yourself:
`GET /api/v1/csrf-token`, then send the value in the `X-CSRFToken` header of every POST/PUT/PATCH/DELETE,
and keep cookies. Fetch a new token after sign-in and sign-out (the secret rotates).

## 5. Automated tests

They need their own database (the tests refuse to run on one whose name lacks "test"):

    docker exec -it lewis-db psql -U lewis -d postgres -c "CREATE DATABASE lewis_test;"
    $env:DATABASE_URL="postgresql://lewis:lewis_dev_password@localhost:5432/lewis_test?schema=public"; npx prisma migrate deploy
    Remove-Item Env:DATABASE_URL
    npm run test:e2e

## 6. Using it in later code

    @Controller('products')
    export class ProductsController {
      @Get('draft')             @StaffOnly()               list() {}
      @Post()                   @StaffOnly('editor')       create(@CurrentStaff() staff: AuthenticatedStaff) {}
      @Post('release')          @StaffOnly('publisher')    release() {}
    }

CSRF is enforced globally on every POST/PUT/PATCH/DELETE. Roles are exact (an editor is not a publisher).
To end every session of a staff member after changing their role or disabling them: `auth_epoch = auth_epoch + 1`.

## 7. Plugging in the paid SMS provider

Implement `SmsSender` (one method, `send(toE164, message)`), add a `case` in `createSmsSender` in `auth.module.ts`,
put the provider's key in `.env`, set `SMS_PROVIDER=<name>`. `console` is refused when `NODE_ENV=production`.

## 8. Where this differs from or extends the design (tell Manzor / the frontend dev)

- OTP is SMS, not TOTP: new `staff.phone`, tables `otp_challenge` and `auth_failure`; `totp_cipher` is now optional and unused.
- Two endpoints the design does not list: `GET /csrf-token` and `POST /sessions/otp-requests` (sign-in is two steps because an SMS code must be sent first).
- Session lifetime is 8 hours, absolute (`SESSION_TTL_MINUTES`). The design gives no number.
- Same-origin is assumed (the design's `/api/v1`). With a separate frontend origin, list it in `ALLOWED_ORIGINS`
  and have the frontend send cookies; or proxy `/api/v1` through the frontend server.
- Error bodies follow the design's `Problem` schema (`application/problem+json`).

## 9. Design v2.0 alignment (Dec 2026)

- Six roles: `editor, publisher, dispatch, finance, reviewer, operator` (migration 0004). Roles stay exact.
- Idle timeout 20 minutes on top of the 8-hour absolute lifetime (`SESSION_IDLE_MINUTES`). An idle session is revoked.
- Step-up: `POST /session/step-up-otp` sends a fresh SMS code (`otp_challenge.purpose = 'step_up'`), consumed once by
  refund decisions (X21), coverage decisions (N26) and the reviewer's review release. Publish (B29) will use the same call.
- `DELETE /session` also ends a buyer session (N04 shares the path). Buyer sessions use a separate `__Host-buyer` cookie
  and never grant staff access.
- Dev seed adds `demo-<role>` accounts so maker/checker can be exercised locally (`SEED_DEMO_STAFF=false` to skip).

## 10. Customer accounts (Dec 2026)

Phone and email are both required at registration and both are proven (SMS code + email code, migration 0006)
before the account exists. Sign-in is phone or email + password; reset sends an SMS code to the number on file.
N01 `signin` works only for registered accounts and never creates one. Contract and test script: `docs/AUTH_HANDOFF.md`.

## 11. Not built yet

- Creating staff, changing passwords and password recovery (the design routes recovery through a custodian). For now: seed script or SQL.
- Customer OTP for checkout (belongs to the commerce phase).
