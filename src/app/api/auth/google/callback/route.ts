import { setAdminSessionCookie } from "@/lib/adminAuth";
import { getClientIp } from "@/lib/clientIp";
import {
  type GoogleProfile,
  OAUTH_STATE_COOKIE,
  exchangeGoogleAuthorizationCode,
  verifyGoogleIdToken,
  verifyOAuthState,
} from "@/lib/googleOAuth";
import { getPublicOrigin } from "@/lib/sameOrigin";
import { trackSiteUserLogin } from "@/lib/siteUserTracking";
import {
  USER_SESSION_COOKIE,
  USER_SESSION_MAX_AGE_SECONDS,
  signUserSession,
} from "@/lib/userSession";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

function clearOAuthStateCookie(response: NextResponse) {
  response.cookies.set(OAUTH_STATE_COOKIE, "", {
    path: "/api/auth/google",
    maxAge: 0,
  });
  return response;
}

// The admin panel and the public site share one identity: signing into
// either one signs in the other, so gated course material and admin access
// never need a second login for the same Google account.
async function setUserSessionCookie(
  response: NextResponse,
  profile: GoogleProfile,
  idToken: string,
  clientIp: string | undefined,
) {
  const sessionToken = await signUserSession({
    email: profile.email,
    name: profile.name,
    picture: profile.picture,
  });
  response.cookies.set(USER_SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: USER_SESSION_MAX_AGE_SECONDS,
  });
  trackSiteUserLogin(idToken, clientIp);
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const stateParam = searchParams.get("state");
  const oauthError = searchParams.get("error");
  const stateCookie = request.cookies.get(OAUTH_STATE_COOKIE)?.value;

  const publicOrigin = getPublicOrigin(request);
  const redirectTo = (path: string) =>
    clearOAuthStateCookie(NextResponse.redirect(new URL(path, publicOrigin)));

  if (oauthError || !code || !stateParam) {
    return redirectTo("/?login_error=google");
  }

  const state = await verifyOAuthState(stateParam);
  if (!state || !stateCookie || state.nonce !== stateCookie) {
    return redirectTo("/?login_error=google");
  }

  const deniedDestination =
    state.intent === "admin" ? "/login-admin-ifa?error=google_denied" : "/?login_error=google";

  let idToken: string;
  try {
    ({ idToken } = await exchangeGoogleAuthorizationCode(code));
  } catch (error) {
    console.error("Google authorization code exchange failed:", error);
    return redirectTo(deniedDestination);
  }

  let profile: GoogleProfile;
  try {
    profile = await verifyGoogleIdToken(idToken);
  } catch (error) {
    console.error("Google id_token verification failed:", error);
    return redirectTo(deniedDestination);
  }

  if (!profile.emailVerified) {
    return redirectTo(deniedDestination);
  }

  if (state.intent === "admin") {
    let backendRes: Response;
    try {
      backendRes = await fetch(`${API_URL}/auth/admin-google-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
    } catch (error) {
      console.error("Failed to reach backend admin-google-login endpoint:", error);
      return redirectTo(deniedDestination);
    }

    if (!backendRes.ok) {
      return redirectTo(deniedDestination);
    }

    const data = await backendRes.json();
    const response = clearOAuthStateCookie(
      NextResponse.redirect(new URL(state.redirectTo, publicOrigin)),
    );
    setAdminSessionCookie(response, data.accessToken);
    await setUserSessionCookie(response, profile, idToken, getClientIp(request));
    return response;
  }

  const response = clearOAuthStateCookie(
    NextResponse.redirect(new URL(state.redirectTo, publicOrigin)),
  );
  await setUserSessionCookie(response, profile, idToken, getClientIp(request));
  return response;
}
