import { type Locale, intlTag } from "@/i18n/config";
import type { TFunction } from "@/i18n/translate";

export type MfaMethod = "none" | "email_otp" | "passkey" | "totp";

export type AdminMfaState = {
  method: MfaMethod;
  maskedEmail: string | null;
  passkeys: {
    id: string;
    deviceName: string | null;
    createdAt: string;
    lastUsedAt: string | null;
  }[];
  totpEnabled: boolean;
  /** Which halves of the step-up are fresh (each lasts 5 minutes). */
  stepUp?: { passphrase: boolean; mfa: boolean; satisfied: boolean };
  /** Unused recovery codes left, out of RECOVERY_CODE_COUNT. */
  recoveryCodesRemaining?: number;
};

/** Number of recovery codes handed out each time they are generated. */
export const RECOVERY_CODE_COUNT = 10;

export type TotpSetup = { secret: string; otpauthUri: string; qrDataUrl: string };

export type AdminOverview = {
  username: string;
  role: string;
  email: string | null;
  lastLoginAt: string | null;
  currentLoginAt: string | null;
  mfa: AdminMfaState;
  activeSessionCount: number;
};

export type AdminSessionItem = {
  id: string;
  current: boolean;
  browser: string;
  os: string;
  device: "mobile" | "desktop";
  ipAddress: string | null;
  loginMethod: string;
  createdAt: string;
  lastSeenAt: string;
};

export type AdminEvent = {
  id: string;
  type: string;
  detail: string | null;
  ipAddress: string | null;
  browser: string | null;
  os: string | null;
  city: string | null;
  country: string | null;
  /** First time this browser+OS pair shows up in the admin's history. */
  newDevice?: boolean;
  /** First time this city+country pair shows up in the admin's history. */
  newLocation?: boolean;
  createdAt: string;
};

const WIB = "Asia/Jakarta";

export function formatDateTime(value: string, locale: Locale = "en"): string {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: WIB,
  }).format(new Date(value));
}

export function formatDate(value: string, locale: Locale = "en"): string {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: WIB,
  }).format(new Date(value));
}

/** "2 hours ago"-style label, computed at render time on the server. */
export function timeAgo(value: string, now: number, t: TFunction): string {
  const seconds = Math.max(0, Math.round((now - new Date(value).getTime()) / 1000));
  if (seconds < 60) return t("just now");
  const minutes = Math.round(seconds / 60);
  if (minutes < 60)
    return minutes === 1 ? t("1 minute ago") : t("{count} minutes ago", { count: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? t("1 hour ago") : t("{count} hours ago", { count: hours });
  const days = Math.round(hours / 24);
  return days === 1 ? t("1 day ago") : t("{count} days ago", { count: days });
}
