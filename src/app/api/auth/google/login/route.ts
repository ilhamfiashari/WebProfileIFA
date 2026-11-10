import { randomBytes } from "node:crypto";
import { canonicalLocalOAuthLogin } from "@/lib/localOAuthOrigin";
import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_MAX_AGE_SECONDS,
  buildGoogleAuthorizationUrl,
  sanitizeRedirectPath,
  signOAuthState,
} from "@/lib/googleOAuth";
import { type NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const intent = searchParams.get("intent") === "admin" ? "admin" : "user";
  const requestedRedirect = searchParams.get("redirect_to");

  const redirectTo =
    intent === "admin"
      ? sanitizeRedirectPath(requestedRedirect, "/admin-ifa", "/admin-ifa")
      : sanitizeRedirectPath(requestedRedirect, "/");

  const nonce = randomBytes(16).toString("hex");

  let authorizationUrl: string;
  let state: string;
  try {
    if (process.env.NODE_ENV !== "production" && process.env.GOOGLE_OAUTH_REDIRECT_URI) {
      // Next's development request URL may normalize 127.0.0.1 to localhost;
      // the actual Host is what the browser uses for its cookie jar.
      const incoming = new URL(request.url);
      const host = request.headers.get("host");
      if (host) incoming.host = host;
      const canonical = canonicalLocalOAuthLogin(
        incoming.href,
        process.env.GOOGLE_OAUTH_REDIRECT_URI,
      );
      if (canonical) return NextResponse.redirect(canonical);
    }
    state = await signOAuthState({ nonce, redirectTo, intent });
    authorizationUrl = buildGoogleAuthorizationUrl(state);
  } catch (error) {
    console.error("Failed to start Google OAuth flow:", error);
    return NextResponse.json({ message: "Google login is not configured" }, { status: 500 });
  }

  const response = NextResponse.redirect(authorizationUrl);
  response.cookies.set(OAUTH_STATE_COOKIE, nonce, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Lax, not Strict: this cookie must be readable when Google redirects the
    // browser back to our callback, which is a top-level cross-site navigation.
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: OAUTH_STATE_MAX_AGE_SECONDS,
  });
  return response;
}
