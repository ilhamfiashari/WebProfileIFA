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

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 10 * MINUTE_MS;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60_000;
export const OTP_MAX_SENDS_PER_SESSION = 5;

export const WEBAUTHN_CHALLENGE_TTL_MS = 5 * MINUTE_MS;
export const MAX_PASSKEYS_PER_ACCOUNT = 10;

export const MFA_METHODS = ['none', 'email_otp', 'passkey'] as const;
export type MfaMethod = (typeof MFA_METHODS)[number];

/** How long ended sessions are kept around before the daily sweep drops them. */
export const SESSION_RETENTION_MS = 30 * DAY_MS;
