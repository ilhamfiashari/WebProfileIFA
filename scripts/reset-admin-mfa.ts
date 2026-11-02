import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

// Recovery for an admin locked out of MFA (e.g. the only passkey device was
// lost): turns MFA off, removes the passkeys and recovery codes, and ends
// every admin session.
// Needs shell access to the server, which is the point — it can't be reached
// from the web. Afterwards sign in with the password and set MFA up again.
const prisma = new PrismaClient();

async function main() {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const admin = await prisma.adminUser.findUnique({ where: { username } });
  if (!admin) {
    console.log(`Admin user "${username}" not found. Nothing to do.`);
    return;
  }

  await prisma.adminUser.update({
    where: { id: admin.id },
    data: { mfaMethod: 'none', totpSecret: null, totpLastUsedStep: null },
  });
  const passkeys = await prisma.adminPasskey.deleteMany({
    where: { adminId: admin.id },
  });
  const recoveryCodes = await prisma.adminRecoveryCode.deleteMany({
    where: { adminId: admin.id },
  });
  const sessions = await prisma.adminSession.updateMany({
    where: { adminId: admin.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await prisma.adminSecurityEvent.create({
    data: {
      adminId: admin.id,
      type: 'mfa_method_changed',
      detail: 'reset from the server (reset:admin-mfa)',
    },
  });

  console.log(`MFA reset for "${username}".`);
  console.log(
    `Removed ${passkeys.count} passkey(s) and ${recoveryCodes.count} recovery code(s), ended ${sessions.count} session(s).`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
