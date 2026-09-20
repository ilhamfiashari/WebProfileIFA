export type MfaMethod = "none" | "email_otp" | "passkey";

export type AdminMfaState = {
  method: MfaMethod;
  maskedEmail: string | null;
  passkeys: {
    id: string;
    deviceName: string | null;
    createdAt: string;
    lastUsedAt: string | null;
  }[];
};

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
  createdAt: string;
};

const WIB = "Asia/Jakarta";

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: WIB,
  }).format(new Date(value));
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: WIB,
  }).format(new Date(value));
}

/** "2 hours ago"-style label, computed at render time on the server. */
export function timeAgo(value: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
