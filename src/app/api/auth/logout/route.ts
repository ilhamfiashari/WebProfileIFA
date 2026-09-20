import { ADMIN_COOKIE } from "@/lib/adminAuth";
import { isTrustedMutation } from "@/lib/sameOrigin";
import { trackSiteUserLogout } from "@/lib/siteUserTracking";
import { callUserAccount } from "@/lib/userAccountApi";
import { USER_SESSION_COOKIE, invalidateSessionChecks, readSessionCookie } from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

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

  const response = NextResponse.json({ success: true });
  response.cookies.set(USER_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  response.cookies.set(ADMIN_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}
