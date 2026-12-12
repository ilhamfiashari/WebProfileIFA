import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { openBackendSession } from "./openUserSession";
import { USER_SESSION_COOKIE, USER_SESSION_MAX_AGE_SECONDS, signUserSession } from "./userSession";

/**
 * The admin panel and the public site share one identity: signing into the
 * panel also signs the owner into the public session (gated course material
 * keys off ADMIN_EMAIL), so it never needs a second login. Best-effort — the
 * admin session is what matters; if the backend can't record a public login,
 * no untracked cookie is issued.
 */
export async function issueOwnerPublicSession(
  request: NextRequest,
  response: NextResponse,
): Promise<void> {
  const adminEmail = process.env.ADMIN_EMAIL?.trim();
  if (!adminEmail) return;

  const session = await openBackendSession(request, adminEmail);
  if (!session || session.mfaRequired) return;

  const sessionToken = await signUserSession({ email: adminEmail }, { sid: session.sid });
  response.cookies.set(USER_SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: USER_SESSION_MAX_AGE_SECONDS,
  });
}
