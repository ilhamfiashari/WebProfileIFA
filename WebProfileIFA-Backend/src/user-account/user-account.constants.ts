const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Hard ceiling on one login, however active — same as the frontend cookie. */
export const SESSION_ABSOLUTE_MS = 7 * DAY_MS;
/**
 * The frontend cookie idles out after 2h; the extra 5 minutes absorbs the
 * throttled lastSeenAt touch so a session isn't listed as dead while its
 * cookie is still valid.
 */
export const SESSION_IDLE_MS = 2 * HOUR_MS + 5 * MINUTE_MS;
export const SESSION_TOUCH_INTERVAL_MS = 5 * MINUTE_MS;
export const MAX_ACTIVE_SESSIONS = 10;
/** How long a freshly logged-in session may sit on the MFA prompt. */
export const MFA_PENDING_MS = 10 * MINUTE_MS;
/** Window after a fresh OTP/passkey check in which MFA settings may change. */
export const STEP_UP_MS = 5 * MINUTE_MS;

/** Wrong passphrases a session may try at step-up before it is revoked. */
export const STEP_UP_MAX_ATTEMPTS = 5;

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 10 * MINUTE_MS;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60_000;
export const OTP_MAX_SENDS_PER_SESSION = 5;

export const WEBAUTHN_CHALLENGE_TTL_MS = 5 * MINUTE_MS;
export const MAX_PASSKEYS_PER_ACCOUNT = 10;

/** "Aplikasi Authenticator" — brand name shown inside the authenticator app
 * next to the account label, and in the otpauth:// URI's issuer field. */
export const TOTP_ISSUER = 'WebProfileIFA';
/** Key-derivation salt for encryptSecret/decryptSecret — shared by the admin
 * and student TOTP secret columns, since they're the same kind of secret. */
export const TOTP_SECRET_PURPOSE = 'totp-secret-v1';
/** ±1 step (30s) either side of "now", to absorb clock drift between the
 * phone and this server. */
export const TOTP_WINDOW_STEPS = 1;

export const MFA_METHODS = ['none', 'email_otp', 'passkey', 'totp'] as const;
export type MfaMethod = (typeof MFA_METHODS)[number];

/** How long ended sessions are kept around before the daily sweep drops them. */
export const SESSION_RETENTION_MS = 30 * DAY_MS;

// "Riwayat Keamanan" — mirrors AdminSecurityEvent's own type list.
export const USER_EVENT_TYPES = [
  'login_success',
  'mfa_failed',
  'step_up_failed',
  'recovery_code_used',
  'recovery_codes_generated',
  'passphrase_set',
  'passphrase_changed',
  'passphrase_reset',
  'mfa_method_changed',
  'passkey_added',
  'passkey_removed',
  'totp_enabled',
  'totp_reset',
  'session_revoked',
  'sessions_revoked',
  'deletion_requested',
  'deletion_cancelled',
  'security_alerts_disabled',
] as const;
export type UserEventType = (typeof USER_EVENT_TYPES)[number];

export type RequestMeta = { ipAddress?: string; userAgent?: string };

/** Same retention as the admin panel's security log. */
export const USER_EVENT_RETENTION_MS = 180 * DAY_MS;
