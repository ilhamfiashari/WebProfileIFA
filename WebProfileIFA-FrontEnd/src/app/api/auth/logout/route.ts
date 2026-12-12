import { ADMIN_COOKIE, ADMIN_MFA_COOKIE, clearAdminCookies } from "@/lib/adminAuth";
import { clientIpHeaders } from "@/lib/clientIp";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { trackSiteUserLogout } from "@/lib/siteUserTracking";
import { callUserAccount } from "@/lib/userAccountApi";
import { USER_SESSION_COOKIE, invalidateSessionChecks, readSessionCookie } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// Clears both sessions regardless of which logout endpoint is called: the
// same Google account can be signed into the public site and the admin
// panel at once, and logging out from either should log out of both.

export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request)) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  // Read from the cookie directly so a login parked on the MFA prompt can
  // still be ended.
  const session = await readSessionCookie();
  if (session) {
    if (!session.mfaPending) trackSiteUserLogout(session.user.email);
    // Ends the login server-side too, so a copy of this cookie is dead the
    // moment the visitor logs out rather than merely forgotten by this browser.
    await callUserAccount("/sessions/end", {
      method: "POST",
      identity: { email: session.user.email, sid: session.sid },
      request,
    });
    invalidateSessionChecks();
  }

  // A signed-in owner has an admin session as well; end it in the backend too.
  const adminToken =
    request.cookies.get(ADMIN_COOKIE)?.value ?? request.cookies.get(ADMIN_MFA_COOKIE)?.value;
  if (adminToken) {
    await fetch(`${API_URL}/admin-security/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}`, ...clientIpHeaders(request) },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    }).catch(() => undefined);
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(USER_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  clearAdminCookies(response);
  return response;
}
