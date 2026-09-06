import "server-only";
import { cookies } from "next/headers";
import {
  type SessionUser,
  USER_SESSION_COOKIE,
  USER_SESSION_MAX_AGE_SECONDS,
  signUserSessionToken,
  verifyUserSessionToken,
} from "./userSessionToken";

// Signing/verifying lives in userSessionToken.ts so the middleware can share
// it (this module can't be imported there — `server-only` and next/headers).
export { USER_SESSION_COOKIE, USER_SESSION_MAX_AGE_SECONDS };
export type { SessionUser };

export async function signUserSession(user: SessionUser): Promise<string> {
  return signUserSessionToken(user);
}

export async function verifyUserSession(token: string): Promise<SessionUser | null> {
  const session = await verifyUserSessionToken(token);
  return session?.user ?? null;
}

/** Use in server components / route handlers that need to know the current visitor. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(USER_SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifyUserSession(token);
}

export function isSuperAdminEmail(email: string): boolean {
  const configured = (process.env.SUPERADMIN_EMAIL || "firman.ashari@if.itera.ac.id")
    .trim()
    .toLowerCase();
  return email.trim().toLowerCase() === configured;
}

const DEFAULT_ALLOWED_MATERIAL_EMAIL_DOMAINS = ["if.itera.ac.id", "student.itera.ac.id"];

// Comma-separated in the env var so ops can add/remove domains without a
// code change, e.g. ALLOWED_MATERIAL_EMAIL_DOMAIN=if.itera.ac.id,student.itera.ac.id
export function isAllowedMaterialDomain(email: string): boolean {
  const configured = process.env.ALLOWED_MATERIAL_EMAIL_DOMAIN;
  const domains = configured
    ? configured
        .split(",")
        .map((domain) => domain.trim().toLowerCase())
        .filter(Boolean)
    : DEFAULT_ALLOWED_MATERIAL_EMAIL_DOMAINS;
  const normalizedEmail = email.trim().toLowerCase();
  return domains.some((domain) => normalizedEmail.endsWith(`@${domain}`));
}

/** Released materials: student-domain accounts and the superadmin. */
export function canDownloadMaterials(user: SessionUser | null): boolean {
  if (!user) return false;
  return isSuperAdminEmail(user.email) || isAllowedMaterialDomain(user.email);
}

/** Not-yet-released materials: superadmin only. */
export function canBypassReleaseGate(user: SessionUser | null): boolean {
  return !!user && isSuperAdminEmail(user.email);
}
