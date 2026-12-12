import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

const login = (process.env.SEED_ADMIN_LOGIN ?? '').toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD ?? '';

if (!login || password.length < 12) {
  throw new Error('Set SEED_ADMIN_LOGIN and SEED_ADMIN_PASSWORD (12+ chars) in .env');
}

await prisma.staff.upsert({
  where: { login },
  update: {},
  create: {
    login,
    passwordHash: await argon2.hash(password),
    role: 'publisher',
    enabled: true,
  },
});

console.log(`Seeded staff: ${login}`);
await prisma.$disconnect();