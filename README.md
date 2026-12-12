# Lewis Jewelry — Backend

NestJS + PostgreSQL + Prisma. Staff-only admin API plus public catalog API.
Design reference: the Manzor System Design package (`openapi-storefront.json` is the API contract).

## Run locally
```bash
npm install
cp .env.example .env
npm run db:up                 # starts Postgres in Docker
npx prisma generate           # creates the Prisma client
npx prisma migrate deploy     # applies prisma/migrations
npm run start:dev             # http://localhost:3000
```
Tests: `npm test`

## Notes
- `.npmrc` sets `legacy-peer-deps=true` because npm hit a peer-dependency resolution error on the default Nest 12 scaffold.
- The initial migration is hand-written so the design's CHECK constraints are kept. Prisma can't express them, so don't let `prisma migrate dev` regenerate it blindly.
- `staff.totp_cipher` is nullable until the OTP decision is made (the design has it NOT NULL).

## Push to a private GitHub repo
```bash
git init -b main
git add .
git commit -m "chore: initial NestJS + Prisma setup"
# GitHub CLI:
gh repo create lewis-backend --private --source=. --push
# or create an empty PRIVATE repo on github.com, then:
# git remote add origin git@github.com:<you>/lewis-backend.git
# git push -u origin main
```
