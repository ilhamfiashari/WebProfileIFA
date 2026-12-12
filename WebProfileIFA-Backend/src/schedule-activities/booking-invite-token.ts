import { createHash, randomBytes } from 'crypto';

// Same shape as the admin password-reset token (see auth.service.ts): the
// raw value only ever exists in the invitation email and briefly in memory,
// while the DB keeps just its hash — a DB leak alone can't be used to
// accept someone else's invite.
export function generateBookingInviteToken(): string {
  return randomBytes(24).toString('base64url');
}

export function hashBookingInviteToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}
