import "server-only";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

// Short-lived, httpOnly, scoped to the one page that needs it — keeps the
// raw token out of the browser's address bar/history/referrer after the
// email link is first clicked, mirroring the backend's own 30-minute
// expiry (see PASSWORD_RESET_EXPIRES_MS in auth.service.ts).
export const RESET_TOKEN_COOKIE = "admin_reset_token";
const RESET_TOKEN_MAX_AGE_SECONDS = 30 * 60;

export function setResetTokenCookie(response: NextResponse, token: string): void {
  response.cookies.set(RESET_TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/reset-password",
    maxAge: RESET_TOKEN_MAX_AGE_SECONDS,
  });
}

export async function getResetTokenCookie(): Promise<string | null> {
  const store = await cookies();
  return store.get(RESET_TOKEN_COOKIE)?.value ?? null;
}

export function clearResetTokenCookie(response: NextResponse): void {
  response.cookies.set(RESET_TOKEN_COOKIE, "", { path: "/reset-password", maxAge: 0 });
}
