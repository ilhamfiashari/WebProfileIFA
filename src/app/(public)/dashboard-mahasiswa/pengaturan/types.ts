import { type Locale, intlTag } from "@/i18n/config";

export type MfaMethod = "none" | "email_otp" | "passkey" | "totp";

export type PasskeySummary = {
  id: string;
  deviceName: string | null;
  createdAt: string;
  lastUsedAt: string | null;
};

export type MfaState = {
  method: MfaMethod;
  /** False for the site owner's own account, which is exempt from MFA. */
  available: boolean;
  maskedEmail: string;
  passkeys: PasskeySummary[];
  totpEnabled: boolean;
  /** Which halves of "verify again" are currently fresh (each lasts 5 minutes). */
  stepUp: { passphrase: boolean; mfa: boolean; satisfied: boolean };
  /** Unused recovery codes left (0 while MFA is off). */
  recoveryCodesRemaining: number;
};

/** How many recovery codes a full set holds. */
export const RECOVERY_CODE_COUNT = 10;

export type PassphraseStatus = { set: boolean; updatedAt: string | null };

export type SecurityNotificationPrefs = {
  enabled: boolean;
  newLogin: boolean;
  failedAttempts: boolean;
  securityChanges: boolean;
};

export type TotpSetup = { secret: string; otpauthUri: string; qrDataUrl: string };

export type AccountSettings = {
  email: string;
  emailVerified: boolean;
  passwordLogin: boolean;
  isStudent: boolean;
  notifyEmail: boolean;
  notifyReminder: boolean;
  mfa: MfaState;
  passphrase: PassphraseStatus;
  securityNotifications: SecurityNotificationPrefs;
  activeSessionCount: number;
  deletionRequest: { id: string; createdAt: string } | null;
};

export type ActiveSession = {
  id: string;
  current: boolean;
  browser: string;
  os: string;
  device: "mobile" | "desktop";
  ipAddress: string | null;
  createdAt: string;
  lastSeenAt: string;
};

export const SECURITY_EVENT_TYPES = [
  "login_success",
  "mfa_failed",
  "mfa_method_changed",
  "passkey_added",
  "passkey_removed",
  "session_revoked",
  "sessions_revoked",
  "deletion_requested",
  "deletion_cancelled",
  "step_up_failed",
  "recovery_code_used",
  "recovery_codes_generated",
  "passphrase_set",
  "passphrase_changed",
  "passphrase_reset",
  "security_alerts_disabled",
] as const;
export type SecurityEventType = (typeof SECURITY_EVENT_TYPES)[number];

export type SecurityEvent = {
  id: string;
  type: SecurityEventType | (string & {});
  detail: string | null;
  ipAddress: string | null;
  browser: string | null;
  os: string | null;
  city: string | null;
  country: string | null;
  /** First time this browser+OS pair shows up in the account's history. */
  newDevice: boolean;
  /** First time this city+country pair shows up in the account's history. */
  newLocation: boolean;
  createdAt: string;
};

export const WIB = "Asia/Jakarta";

export function formatDateTime(locale: Locale, value: string): string {
  return new Intl.DateTimeFormat(intlTag(locale), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: WIB,
  }).format(new Date(value));
}

export function formatDate(locale: Locale, value: string): string {
  return new Intl.DateTimeFormat(intlTag(locale), {
    dateStyle: "long",
    timeZone: WIB,
  }).format(new Date(value));
}

export function formatTime(locale: Locale, value: string): string {
  return new Intl.DateTimeFormat(intlTag(locale), {
    timeStyle: "short",
    timeZone: WIB,
  }).format(new Date(value));
}
