import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

const login = (process.env.SEED_ADMIN_LOGIN ?? '').toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD ?? '';
const phone = process.env.SEED_ADMIN_PHONE ?? '';

if (!login || password.length < 12) {
  throw new Error('Set SEED_ADMIN_LOGIN and SEED_ADMIN_PASSWORD (12+ chars) in .env');
}

if (!/^\+[1-9][0-9]{7,14}$/.test(phone)) {
  throw new Error('SEED_ADMIN_PHONE must be E.164, e.g. +201000000000');
}

await prisma.staff.upsert({
  where: { login },
  update: { phone },
  create: {
    login,
    passwordHash: await argon2.hash(password),
    phone,
    role: 'publisher',
    enabled: true,
  },
});

console.log(`Seeded staff: ${login}`);
await prisma.$disconnect();
