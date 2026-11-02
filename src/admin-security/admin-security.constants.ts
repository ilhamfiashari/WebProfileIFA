export const ADMIN_EVENT_TYPES = [
  'login_success',
  'login_failed',
  'mfa_failed',
  'step_up_failed',
  'recovery_code_used',
  'recovery_codes_generated',
  'password_changed',
  'password_reset',
  'mfa_method_changed',
  'passkey_added',
  'passkey_removed',
  'totp_enabled',
  'totp_reset',
  'session_revoked',
  'sessions_revoked',
  'security_alerts_disabled',
] as const;
export type AdminEventType = (typeof ADMIN_EVENT_TYPES)[number];

export const MAX_ACTIVE_ADMIN_SESSIONS = 10;
// Wrong passphrases a session may try at step-up before it is revoked.
export const STEP_UP_MAX_ATTEMPTS = 5;
export const ADMIN_SESSION_TOUCH_INTERVAL_MS = 5 * 60_000;
export const ADMIN_EVENT_RETENTION_MS = 180 * 24 * 60 * 60_000;
export const ADMIN_SESSION_RETENTION_MS = 30 * 24 * 60 * 60_000;

const UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

/**
 * How long an admin session (and its JWT) lives. Read from the same
 * JWT_EXPIRES_IN the token is signed with, so the database row and the token
 * expire together; anything unparsable falls back to the 2h default.
 */
export function adminSessionLifetimeMs(): number {
  const raw = (process.env.JWT_EXPIRES_IN || '2h').trim();
  const match = /^(\d+)\s*([smhd])?$/.exec(raw);
  if (!match) return 2 * 3_600_000;
  const amount = Number(match[1]);
  // A bare number is seconds, as in the `jsonwebtoken` convention.
  const unit = UNIT_MS[match[2] ?? 's'];
  return amount * unit;
}

export type RequestMeta = { ipAddress?: string; userAgent?: string };
