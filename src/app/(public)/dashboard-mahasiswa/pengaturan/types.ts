import { type Locale, intlTag } from "@/i18n/config";

export type MfaMethod = "none" | "email_otp" | "passkey";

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
};

export type AccountSettings = {
  email: string;
  emailVerified: boolean;
  passwordLogin: boolean;
  isStudent: boolean;
  notifyEmail: boolean;
  notifyReminder: boolean;
  mfa: MfaState;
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

export const WIB = "Asia/Jakarta";

export function formatDateTime(locale: Locale, value: string): string {
  return new Intl.DateTimeFormat(intlTag(locale), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: WIB,
  }).format(new Date(value));
}

export function formatDate(locale: Locale, value: string): string {
  return new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "long", timeZone: WIB }).format(
    new Date(value),
  );
}
