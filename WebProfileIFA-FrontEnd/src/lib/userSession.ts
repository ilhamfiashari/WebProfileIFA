import "server-only";
import { cookies } from "next/headers";
import { getMyThesisProfile } from "@/utils/api";
import { callUserAccount } from "./userAccountApi";
import {
  type SessionUser,
  USER_SESSION_COOKIE,
  USER_SESSION_MAX_AGE_SECONDS,
  type VerifiedSession,
  signUserSessionToken,
  verifyUserSessionToken,
} from "./userSessionToken";

// Signing/verifying lives in userSessionToken.ts so the middleware can share
// it (this module can't be imported there — `server-only` and next/headers).
export { USER_SESSION_COOKIE, USER_SESSION_MAX_AGE_SECONDS };
export type { SessionUser };

export async function signUserSession(
  user: SessionUser,
  options: { sid: string; mfaPending?: boolean },
): Promise<string> {
  return signUserSessionToken(user, options);
}

export async function verifyUserSession(token: string): Promise<SessionUser | null> {
  const session = await verifyUserSessionToken(token);
  return session?.user ?? null;
}

// A signed cookie alone can't be revoked, so every read also asks the backend
// whether the login behind it still stands ("Sesi Login Aktif" can end it
// from another device). Asking on every render would put a round-trip in
// front of every page; a short in-process cache makes it at most one call per
// login per half-minute, at the cost of a revoked login lingering that long
// on a *different* process — the process that handled the revoke clears its
// own cache immediately (see invalidateSessionChecks).
const SESSION_CHECK_TTL_MS = 30_000;
const SESSION_CHECK_CACHE_LIMIT = 500;
// Route handlers and pages are bundled separately, so a module-level Map would
// be one copy per bundle and a revoke handled by a route handler would never
// reach the cache the pages read. Hanging it off globalThis gives the whole
// process one shared instance.
type SessionCheckCache = Map<string, { valid: boolean; at: number }>;
const cacheHolder = globalThis as typeof globalThis & { __userSessionChecks?: SessionCheckCache };
const sessionChecks: SessionCheckCache = (cacheHolder.__userSessionChecks ??= new Map());

export function invalidateSessionChecks(): void {
  sessionChecks.clear();
}

async function backendConfirmsSession(session: VerifiedSession): Promise<boolean> {
  const key = `${session.sid}:${session.user.email}`;
  const cached = sessionChecks.get(key);
  if (cached && Date.now() - cached.at < SESSION_CHECK_TTL_MS) return cached.valid;

  const result = await callUserAccount<{ state?: string }>("/sessions/check", {
    method: "POST",
    identity: { email: session.user.email, sid: session.sid },
  });

  // A backend that is down (or answering 5xx) can't say the session was
  // revoked, and taking every logged-in visitor offline because of it would
  // be worse than the gap. A clear "no" (4xx, or a state other than active)
  // is honoured. The MFA gate does not depend on this call: it lives in the
  // signed token (`mfaPending`), so an outage can't be used to skip it.
  if (result.unavailable) {
    console.error("Could not confirm user session with the backend; trusting the cookie.");
    return true;
  }

  const valid = result.ok && result.data?.state === "active";
  if (sessionChecks.size >= SESSION_CHECK_CACHE_LIMIT) sessionChecks.clear();
  sessionChecks.set(key, { valid, at: Date.now() });
  return valid;
}

/**
 * The verified cookie contents only — no backend confirmation and no MFA
 * gating. For the few callers (MFA prompt endpoints, logout) that must work
 * on a login that isn't fully active; everything else wants getCurrentSession.
 */
export async function readSessionCookie(): Promise<VerifiedSession | null> {
  const store = await cookies();
  const token = store.get(USER_SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifyUserSessionToken(token);
}

/** The signed-in visitor plus the id of the login they are using. */
export async function getCurrentSession(): Promise<{ user: SessionUser; sid: string } | null> {
  const session = await readSessionCookie();
  // A login that still owes its MFA check is not a login.
  if (!session || session.mfaPending) return null;
  if (!(await backendConfirmsSession(session))) return null;
  return { user: session.user, sid: session.sid };
}

/** Use in server components / route handlers that need to know the current visitor. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  return (await getCurrentSession())?.user ?? null;
}

/**
 * The visitor mid-login, parked on the MFA prompt. Confirms with the backend
 * that the login really is waiting for a second factor (and which one).
 */
export async function getPendingMfaSession(): Promise<{
  user: SessionUser;
  sid: string;
  method: "email_otp" | "passkey" | "totp";
  maskedEmail: string;
} | null> {
  const session = await readSessionCookie();
  if (!session?.mfaPending) return null;

  const result = await callUserAccount<{ state?: string; mfaMethod?: string | null }>(
    "/sessions/check",
    { method: "POST", identity: { email: session.user.email, sid: session.sid } },
  );
  if (!result.ok || result.data?.state !== "mfa_pending") return null;
  const method = result.data.mfaMethod;
  if (method !== "email_otp" && method !== "passkey" && method !== "totp") return null;

  const [local, domain] = session.user.email.split("@");
  const visible = local.slice(0, Math.min(2, local.length));
  return {
    user: session.user,
    sid: session.sid,
    method,
    maskedEmail: `${visible}${"*".repeat(Math.max(local.length - visible.length, 3))}@${domain}`,
  };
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

/**
 * Released materials: student-domain accounts, the superadmin, and any email
 * already registered as one of the owner's thesis-supervision students —
 * some of those finish registration with a personal Gmail rather than an
 * ITERA-domain address, and being a real supervised student should be
 * enough on its own, independent of which email they logged in with.
 */
export async function canDownloadMaterials(user: SessionUser | null): Promise<boolean> {
  if (!user) return false;
  if (isSuperAdminEmail(user.email) || isAllowedMaterialDomain(user.email)) return true;
  const { profile } = await getMyThesisProfile(user.email);
  return profile !== null;
}

/** Not-yet-released materials: superadmin only. */
export function canBypassReleaseGate(user: SessionUser | null): boolean {
  return !!user && isSuperAdminEmail(user.email);
}
