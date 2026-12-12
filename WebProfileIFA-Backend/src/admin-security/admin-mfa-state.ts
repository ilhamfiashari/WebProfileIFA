import type { PrismaService } from '../prisma/prisma.service';
import {
  MFA_METHODS,
  type MfaMethod,
} from '../user-account/user-account.constants';

/**
 * The method actually demanded after an admin login. A passkey method with
 * no passkey behind it could never be satisfied, so it is treated as off
 * rather than locking the admin out over an inconsistent row.
 */
export async function getAdminMfaMethod(
  prisma: PrismaService,
  adminId: string,
): Promise<MfaMethod> {
  const admin = await prisma.adminUser.findUnique({
    where: { id: adminId },
    select: { mfaMethod: true, totpSecret: true },
  });
  const method = admin?.mfaMethod;
  if (!method || !(MFA_METHODS as readonly string[]).includes(method)) {
    return 'none';
  }
  if (method === 'passkey') {
    const count = await prisma.adminPasskey.count({ where: { adminId } });
    return count > 0 ? 'passkey' : 'none';
  }
  if (method === 'totp' && !admin?.totpSecret) {
    return 'none';
  }
  return method as MfaMethod;
}
