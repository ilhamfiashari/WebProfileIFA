import type { PrismaService } from '../prisma/prisma.service';
import { MFA_METHODS, type MfaMethod } from './user-account.constants';

export function isAdminEmail(email: string): boolean {
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return !!admin && admin === email.trim().toLowerCase();
}

/**
 * The method that will actually be demanded at login. The site owner is
 * exempt: their Google login also mints the admin session, which has its own
 * protections, and an MFA prompt in between would have to be able to carry
 * that grant across — so enrolling is refused for them and this never
 * requires it even if a row somehow exists.
 */
export async function getEffectiveMfaMethod(
  prisma: PrismaService,
  email: string,
): Promise<MfaMethod> {
  if (isAdminEmail(email)) return 'none';
  const setting = await prisma.userSecuritySetting.findUnique({
    where: { email },
  });
  const method = setting?.mfaMethod;
  if (!method || !(MFA_METHODS as readonly string[]).includes(method)) {
    return 'none';
  }
  if (method === 'passkey') {
    // A passkey method with no passkey left could never be satisfied; don't
    // lock the account out over an inconsistent row.
    const count = await prisma.userPasskey.count({ where: { email } });
    return count > 0 ? 'passkey' : 'none';
  }
  if (method === 'totp' && !setting?.totpSecret) {
    // Same reasoning: a totp method with no secret behind it (e.g. reset)
    // could never be satisfied.
    return 'none';
  }
  return method as MfaMethod;
}
