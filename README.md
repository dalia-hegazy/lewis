# Lewis Jewelry — Backend

NestJS 12 + PostgreSQL 16 + Prisma 6 (Rust-free client over `pg`). Storefront, commerce and staff API
built against **System Design v2.0 (14 Dec 2026)** and the approved **Lewis-Home-Mix-v14** storefront.
API base: `/api/v1`. Dev docs: `/docs` (Swagger). Contract notes: `docs/IMPLEMENTATION_STATUS.md`.

## Run locally
```bash
npm install
cp .env.example .env          # set AUTH_SECRET and SEED_ADMIN_PASSWORD
npm run db:up                 # Postgres in Docker
npx prisma migrate deploy     # 0001…0006 (hand-written SQL, keeps CHECK rules)
npx prisma generate
npx prisma db seed            # admin (publisher) + demo-<role> staff in dev
npm run db:dummy              # demo catalogue + stock + coverage (re-runnable)
npm run start:dev             # API + in-process workers on :3000
```
Production runs two processes from one build: `npm run start:prod` (web, `WORKERS_IN_PROCESS=false`)
and `npm run start:worker` (feed pulls, payment verification, expiry sweep, message outbox).

## Try a purchase (dev)
1. `GET /csrf-token`, then `POST /carts` (Idempotency-Key) → guest cookie + cart (ETag `"1"`).
2. `PUT /cart/lines/DEMO-R-101 {"qty":1}` with `If-Match: "1"`.
3. `POST /auth/challenges {"email":..,"purpose":"checkout"}` → code in the log (`[DevEmail]`) → `POST /auth/confirm`.
4. `POST /cart/quote` (If-Match `"2"`, zone `cairo`, method `insured`) → `quoteToken`, `policyRef`.
5. `POST /orders` with the delivery, token and policy → order `awaiting`, stock held.
6. `POST /orders/{id}/attempts` → `redirectUrl` to the mock hosted page → **Pay**.
7. The signed webhook is verified by the worker → order `confirmed`, receipt email queued.

Staff: `POST /sessions/otp-requests` → SMS code in the log (`[DevSMS]`) → `POST /sessions`.
Customer accounts and the frontend auth contract: `docs/AUTH_HANDOFF.md`.
Approvals (refund/coverage decisions, review release) need a fresh code from `POST /session/step-up-otp`.

## Tests
```bash
npm test            # unit (pricing engine worked examples)
npm run test:e2e    # needs TEST_DATABASE_URL (db name must contain "test"), migrated
```

## Pending integrations (adapters ready, swap by env)
| Dependency | Now | Activate |
|---|---|---|
| Paid gold price API | `GOLD_FEED_PROVIDER=mock` | implement `map()` in `src/feed/providers/paid-gold.provider.ts`, set `GOLD_FEED_PROVIDER=paid` + URL/key |
| Paymob | `PAYMENT_PROVIDER=mock` + dev page | set `PAYMENT_PROVIDER=paymob` + `PAYMOB_*`; run D100 sandbox scenarios |
| SMS provider | `SMS_PROVIDER=console` | implement `SmsSender`, add a case in `auth.module.ts` |
| Email provider | `EMAIL_PROVIDER=console` | implement `EmailSender`, add a case in `platform.module.ts` |

## Notes
- `.npmrc` sets `legacy-peer-deps=true` (Nest 12 peer resolution).
- Migrations are hand-written so the design's CHECK/partial-unique rules survive. Don't let `prisma migrate dev` regenerate them.
- The Prisma client is `engineType = "client"` with `@prisma/adapter-pg`: no query-engine binary is downloaded or deployed.
