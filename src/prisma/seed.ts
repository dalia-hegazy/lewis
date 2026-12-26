import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

try {
  process.loadEnvFile('.env');
} catch {
  /* use real env */
}
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const login = (process.env.SEED_ADMIN_LOGIN ?? '').toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD ?? '';
const phone = process.env.SEED_ADMIN_PHONE ?? '';

if (!login || password.length < 12) {
  throw new Error(
    'Set SEED_ADMIN_LOGIN and SEED_ADMIN_PASSWORD (12+ chars) in .env',
  );
}
if (!/^\+[1-9][0-9]{7,14}$/.test(phone)) {
  throw new Error('SEED_ADMIN_PHONE must be E.164, e.g. +201000000000');
}

const hash = await argon2.hash(password);
await prisma.staff.upsert({
  where: { login },
  update: { phone },
  create: {
    login,
    passwordHash: hash,
    phone,
    role: 'publisher',
    enabled: true,
  },
});
console.log(`Seeded staff: ${login} (publisher)`);

if (
  process.env.NODE_ENV !== 'production' &&
  process.env.SEED_DEMO_STAFF !== 'false'
) {
  for (const role of [
    'editor',
    'dispatch',
    'finance',
    'reviewer',
    'operator',
  ]) {
    const l = `demo-${role}`;
    await prisma.staff.upsert({
      where: { login: l },
      update: { phone, role },
      create: { login: l, passwordHash: hash, phone, role, enabled: true },
    });
    console.log(`Seeded staff: ${l} (${role})`);
  }

  for (const role of ['dispatch', 'finance', 'reviewer']) {
    const l = `${role}_qa`;
    const data = { passwordHash: hash, phone, role, enabled: true };
    await prisma.staff.upsert({
      where: { login: l },
      update: data,
      create: { login: l, ...data },
    });
    console.log(`Seeded staff: ${l} (${role})`);
  }
}
await prisma.$disconnect();
