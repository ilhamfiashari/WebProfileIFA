import 'dotenv/config';
import { randomBytes } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/common/password-hash';

const prisma = new PrismaClient();

function generatePassword(length = 20): string {
  const alphabet =
    'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*';
  const bytes = randomBytes(length);
  let password = '';
  for (let i = 0; i < length; i++) {
    password += alphabet[bytes[i] % alphabet.length];
  }
  return password;
}

async function main() {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const existing = await prisma.adminUser.findUnique({ where: { username } });

  if (existing) {
    console.log(`Admin user "${username}" already exists. Nothing to do.`);
    console.log('Use the "Change password" screen in the admin panel to rotate credentials.');
    return;
  }

  const password = process.env.ADMIN_PASSWORD || generatePassword();
  const passwordHash = await hashPassword(password);

  await prisma.adminUser.create({
    data: { username, passwordHash },
  });

  console.log('Admin user created.');
  console.log(`  username: ${username}`);
  console.log(`  password: ${password}`);
  console.log('');
  console.log('This password is shown once and not stored anywhere in plain text.');
  console.log('Log in and change it immediately from the admin panel.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
