import { ADMIN_COOKIE } from "@/lib/adminCookie";
import { getPublicOrigin } from "@/lib/sameOrigin";
import {
  USER_SESSION_COOKIE,
  USER_SESSION_IDLE_SECONDS,
  signUserSessionToken,
  verifyUserSessionToken,
} from "@/lib/userSessionToken";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Slides the student/public session forward on every request, so it stays
 * alive while someone is using the site and dies USER_SESSION_IDLE_SECONDS
 * after their last one — an automatic logout on inactivity. A token that has
 * already lapsed (or blown past the absolute ceiling) gets its cookie
 * cleared here rather than lingering as a dead credential in the browser.
 *
 * The admin session needs no equivalent: its JWT is minted by the backend
 * with a 2h expiry and is never renewed, so it is already at least as strict.
 */
async function refreshUserSession(request: NextRequest, response: NextResponse) {
  // The login/callback/logout handlers set this cookie themselves; racing
  // them with a second Set-Cookie here would be ambiguous.
  if (request.nextUrl.pathname.startsWith("/api/auth/")) return;

  const token = request.cookies.get(USER_SESSION_COOKIE)?.value;
  if (!token) return;

  const session = await verifyUserSessionToken(token);
  if (!session) {
    response.cookies.set(USER_SESSION_COOKIE, "", { path: "/", maxAge: 0 });
    return;
  }

  // A login parked on the MFA prompt keeps its short, fixed deadline: sliding
  // it forward would let an unfinished login idle its way past the window.
  if (session.mfaPending) return;

  response.cookies.set(
    USER_SESSION_COOKIE,
    await signUserSessionToken(session.user, {
      sid: session.sid,
      sessionStart: session.sessionStart,
    }),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: USER_SESSION_IDLE_SECONDS,
    },
  );
}

export async function proxy(request: NextRequest) {
  const hasSession = request.cookies.has(ADMIN_COOKIE);
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin-ifa") && !hasSession) {
    return NextResponse.redirect(new URL("/login-admin-ifa", getPublicOrigin(request)));
  }

  if (pathname === "/login-admin-ifa" && hasSession) {
    return NextResponse.redirect(new URL("/admin-ifa", getPublicOrigin(request)));
  }

  const response = NextResponse.next();
  await refreshUserSession(request, response);
  return response;
}

export const config = {
  // Everything except static assets: the session can only be kept alive (or
  // expired) on requests the middleware actually sees.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/|templates/).*)"],
};
