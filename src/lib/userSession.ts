import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

// Separate cookie namespace from ADMIN_COOKIE (adminCookie.ts) — a public/student
// session must never be mistakable for an admin panel session.
export const USER_SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-user_session" : "user_session";

export const USER_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type SessionUser = {
  email: string;
  name?: string;
  picture?: string;
};

function getSecretKey(): Uint8Array {
  const secret = process.env.USER_SESSION_SECRET;
  if (!secret) {
    throw new Error("USER_SESSION_SECRET environment variable is not set");
  }
  return new TextEncoder().encode(secret);
}

export async function signUserSession(user: SessionUser): Promise<string> {
  return new SignJWT({ email: user.email, name: user.name, picture: user.picture })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${USER_SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifyUserSession(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.email !== "string") return null;
    return {
      email: payload.email,
      name: typeof payload.name === "string" ? payload.name : undefined,
      picture: typeof payload.picture === "string" ? payload.picture : undefined,
    };
  } catch {
    return null;
  }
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
