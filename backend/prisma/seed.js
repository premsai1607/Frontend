import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is missing. Add it to backend/.env before seeding.');
  process.exit(1);
}

const email = (process.env.ADMIN_EMAIL || 'admin@yaad.app').trim().toLowerCase();
// No default password: a well-known default is the first thing attackers try.
const password = process.env.ADMIN_PASSWORD;
const name = process.env.ADMIN_NAME || 'Yaad Admin';

const strongEnough = (value) =>
  typeof value === 'string' &&
  value.length >= 12 &&
  /[a-z]/.test(value) &&
  /[A-Z]/.test(value) &&
  /\d/.test(value) &&
  /[^A-Za-z0-9]/.test(value) &&
  !/^admin@123456$/i.test(value);

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

const plans = [
  {
    name: 'Free',
    slug: 'free',
    description: 'Personal reminders for everyday use',
    priceMonthly: 0,
    priceYearly: 0,
    currency: 'INR',
    features: ['Unlimited personal reminders', 'Friends and shared reminders', 'Local notifications'],
    maxReminders: null,
    isActive: true,
    isPopular: false,
    sortOrder: 0,
  },
  {
    name: 'Pro',
    slug: 'pro',
    description: 'Extra power for busy people',
    priceMonthly: 149,
    priceYearly: 1490,
    currency: 'INR',
    features: ['Everything in Free', 'Priority support', 'Advanced reminder limits', 'Upcoming billing tools'],
    maxReminders: null,
    isActive: true,
    isPopular: true,
    sortOrder: 1,
  },
  {
    name: 'Family',
    slug: 'family',
    description: 'Share reminders across a household',
    priceMonthly: 299,
    priceYearly: 2990,
    currency: 'INR',
    features: ['Everything in Pro', 'Up to 5 family members', 'Shared household boards'],
    maxReminders: null,
    isActive: true,
    isPopular: false,
    sortOrder: 2,
  },
];

try {
  const existing = await prisma.admin.findUnique({ where: { email } });
  if (password && !strongEnough(password)) {
    console.error(
      'ADMIN_PASSWORD is too weak. Use 12+ characters with upper and lower case letters, a number and a symbol.'
    );
    process.exitCode = 1;
  } else if (password) {
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.admin.upsert({
      where: { email },
      // Setting a new password also signs out every existing admin session.
      update: { name, passwordHash, tokenVersion: { increment: 1 }, failedLogins: 0, lockedUntil: null },
      create: { name, email, passwordHash },
    });
    console.log(`Admin account is ready: ${email}`);
  } else if (existing) {
    console.log(`Admin account ${email} already exists; password unchanged (set ADMIN_PASSWORD to change it).`);
  } else {
    console.error('No admin exists yet. Set ADMIN_EMAIL and ADMIN_PASSWORD, then run the seed again.');
    process.exitCode = 1;
  }

  for (const plan of plans) {
    await prisma.subscriptionPlan.upsert({
      where: { slug: plan.slug },
      update: plan,
      create: plan,
    });
  }
  console.log(`Subscription plans ready: ${plans.map((plan) => plan.slug).join(', ')}`);
} finally {
  await prisma.$disconnect();
}
