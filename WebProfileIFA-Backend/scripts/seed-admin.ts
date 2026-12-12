import 'dotenv/config';
import { randomInt } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/common/password-hash';

const prisma = new PrismaClient();

function generatePassword(length = 20): string {
  const alphabet =
    'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += alphabet[randomInt(0, alphabet.length)];
  }
  return password;
}

async function main() {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const existing = await prisma.adminUser.findUnique({ where: { username } });

  if (existing) {
    console.log('Admin user already exists. Nothing to do.');
    console.log('Use the "Change password" screen in the admin panel to rotate credentials.');
    return;
  }

  const configuredPassword = process.env.ADMIN_PASSWORD;
  const generatedPassword = configuredPassword ? null : generatePassword();
  const passwordHash = await hashPassword(
    configuredPassword || generatedPassword!,
  );

  await prisma.adminUser.create({
    data: { username, passwordHash },
  });

  console.log('Admin user created.');
  if (generatedPassword) {
    console.log(`  generated password: ${generatedPassword}`);
    console.log('  (shown once and not stored anywhere in plain text)');
  } else {
    console.log('  (used password from environment)');
  }
  console.log('');
  console.log('Log in and change the password if needed from the admin panel.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
