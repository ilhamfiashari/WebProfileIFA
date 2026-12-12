import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextResponse } from "next/server";
import { ADMIN_COOKIE, ADMIN_MFA_COOKIE, ADMIN_MFA_PENDING_SECONDS } from "./adminCookie";

export { ADMIN_COOKIE, ADMIN_MFA_COOKIE };
const API_URL = process.env.API_URL || "http://localhost:3000/api";

export type AdminUser = { id: string; username: string };

export async function getAdminToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(ADMIN_COOKIE)?.value ?? null;
}

export async function getAdminUser(): Promise<AdminUser | null> {
  const token = await getAdminToken();
  if (!token) return null;

  try {
    const res = await fetch(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as AdminUser;
  } catch (error) {
    console.error("Failed to verify admin session:", error);
    return null;
  }
}

/** Use in server components under /admin-ifa. Redirects to the login page if not authenticated. */
export async function requireAdminUser(): Promise<AdminUser> {
  const user = await getAdminUser();
  if (!user) redirect("/login-admin-ifa");
  return user;
}

function readJwtExpirySeconds(token: string): number | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64").toString("utf-8"));
    if (typeof payload.exp !== "number") return null;
    return Math.max(60, payload.exp - Math.floor(Date.now() / 1000));
  } catch {
    return null;
  }
}

/**
 * Sets the admin session cookie from a backend-issued JWT. Shared by the
 * password login route and the "Login dengan Google" callback so both stay
 * identical. SameSite=Lax (not Strict) is required here: the Google path sets
 * this cookie on the response that redirects back from the OAuth callback,
 * and a Strict cookie is not reliably sent on the follow-up navigation to
 * /admin-ifa because the browser still considers that redirect chain
 * cross-site (it passed through accounts.google.com). CSRF protection for
 * mutations comes from isTrustedMutation()'s Origin/Referer check, not from
 * this attribute.
 */
export function setAdminSessionCookie(response: NextResponse, accessToken: string): void {
  response.cookies.set(ADMIN_COOKIE, accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: readJwtExpirySeconds(accessToken) ?? 60 * 60 * 2,
  });
}

/** Parks the JWT of a login that still owes its MFA check (see ADMIN_MFA_COOKIE). */
export function setAdminMfaPendingCookie(response: NextResponse, accessToken: string): void {
  response.cookies.set(ADMIN_MFA_COOKIE, accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_MFA_PENDING_SECONDS,
  });
}

export function clearAdminCookies(response: NextResponse): void {
  for (const name of [ADMIN_COOKIE, ADMIN_MFA_COOKIE]) {
    response.cookies.set(name, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
}

export async function getAdminMfaToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(ADMIN_MFA_COOKIE)?.value ?? null;
}
