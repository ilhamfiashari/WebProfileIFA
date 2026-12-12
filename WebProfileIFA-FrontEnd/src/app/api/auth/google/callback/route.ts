import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, normalizeLocale } from "@/i18n/config";
import { setAdminMfaPendingCookie, setAdminSessionCookie } from "@/lib/adminAuth";
import { clientIpHeaders, clientUserAgentHeader, getClientIp } from "@/lib/clientIp";
import {
  type GoogleProfile,
  OAUTH_STATE_COOKIE,
  exchangeGoogleAuthorizationCode,
  verifyGoogleIdToken,
  verifyOAuthState,
} from "@/lib/googleOAuth";
import { openBackendSession } from "@/lib/openUserSession";
import { PERWALIAN_OPEN } from "@/lib/perwalian";
import { getPublicOrigin } from "@/lib/sameOrigin";
import { trackSiteUserLogin } from "@/lib/siteUserTracking";
import {
  USER_SESSION_COOKIE,
  USER_SESSION_MAX_AGE_SECONDS,
  isSuperAdminEmail,
  signUserSession,
} from "@/lib/userSession";
import { USER_SESSION_MFA_PENDING_SECONDS } from "@/lib/userSessionToken";
import { getMyThesisProfile, getPerwalianAccess } from "@/utils/api";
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
//
// Every login is recorded as a backend session first; its id rides in the
// cookie, which is what lets "Sesi Login Aktif" list and end it later. If the
// account has MFA on, the cookie is issued in a "pending" state that the rest
// of the site treats as logged-out until the second factor is confirmed.
// openBackendSession returns null when the session could not be recorded — the
// login then fails rather than falling back to an untracked, unrevocable
// cookie.
async function setUserSessionCookie(
  request: NextRequest,
  response: NextResponse,
  profile: GoogleProfile,
  idToken: string,
  session: { sid: string; mfaRequired: boolean },
) {
  const sessionToken = await signUserSession(
    { email: profile.email, name: profile.name, picture: profile.picture },
    { sid: session.sid, mfaPending: session.mfaRequired },
  );
  response.cookies.set(USER_SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: session.mfaRequired ? USER_SESSION_MFA_PENDING_SECONDS : USER_SESSION_MAX_AGE_SECONDS,
  });
  trackSiteUserLogin(idToken, getClientIp(request));
}

// A student who has exactly one kind of access (thesis supervision OR
// Perwalian) always lands straight on that dashboard after login,
// regardless of where the login link was clicked from (calendar widget,
// course-material gate, the main site's own header, etc.) — that dashboard
// is the one place that's actually useful to them, so there's no reason to
// send them back to wherever they happened to log in.
//
// A student with BOTH kinds of access is different: neither dashboard is
// the obvious single destination, so they land on the main site instead
// and pick from the header's own "Dashboard" dropdown (see UserAuthMenu).
//
// Signing in from one of the two dashboards' own login gate is the one
// exception either way — clicking "Login" on that specific page means "let
// me into this one", not "ask me which one I meant", so it's always
// honored even for a dual-access student.
//
// The very first time a thesis student ever logs in, they're routed through
// /announcement-web first instead — it records its own acknowledgement via
// hasSeenAnnouncement, so every login after that goes straight to the
// dashboard as before.
async function resolveRedirectDestination(
  email: string,
  fallback: string,
): Promise<{ destination: string; locale: string | null }> {
  const [{ profile }, perwalian] = await Promise.all([
    getMyThesisProfile(email),
    PERWALIAN_OPEN ? getPerwalianAccess(email) : Promise.resolve({ access: null, error: null }),
  ]);
  const isThesisStudent = profile !== null;
  const isPerwalianStudent = Boolean(perwalian.access?.registered && perwalian.access.student);
  const locale = profile?.locale ?? null;

  const toDashboardMahasiswa = () =>
    profile && !profile.hasSeenAnnouncement
      ? {
          destination: `/announcement-web?next=${encodeURIComponent("/dashboard-mahasiswa")}`,
          locale,
        }
      : { destination: "/dashboard-mahasiswa", locale };

  if (fallback.startsWith("/perwalian-mhs-ifa")) {
    return { destination: fallback, locale };
  }
  if (fallback.startsWith("/dashboard-mahasiswa")) {
    return isThesisStudent ? toDashboardMahasiswa() : { destination: fallback, locale };
  }

  if (isThesisStudent && isPerwalianStudent) return { destination: fallback, locale };
  if (isPerwalianStudent) return { destination: "/perwalian-mhs-ifa", locale };
  if (isThesisStudent) return toDashboardMahasiswa();
  return { destination: fallback, locale };
}

// A browser with no language choice yet adopts the one saved on the account, so
// the dashboard opens in the language the student picked on another device.
// An existing cookie is left alone: it is the choice made in this browser.
function seedLocaleCookie(request: NextRequest, response: NextResponse, locale: string | null) {
  if (!locale || request.cookies.get(LOCALE_COOKIE)) return;
  response.cookies.set(LOCALE_COOKIE, normalizeLocale(locale), {
    path: "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}

// Backend independently re-verifies the id_token and only issues a session
// if the email matches ADMIN_EMAIL, so this is safe to attempt for every
// public login — it's a silent no-op for anyone but the site owner.
//
// `mfa`: the account has a second factor set up, so the backend issued a
// pending login instead of a usable one. The caller must send the browser to
// the admin verification prompt rather than into the panel.
type AdminGrant =
  | { kind: "denied" }
  | { kind: "granted"; accessToken: string }
  | { kind: "mfa"; accessToken: string };

async function requestAdminGrant(request: NextRequest, idToken: string): Promise<AdminGrant> {
  try {
    const backendRes = await fetch(`${API_URL}/auth/admin-google-login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...clientIpHeaders(request),
        ...clientUserAgentHeader(request),
      },
      body: JSON.stringify({ idToken }),
    });
    if (!backendRes.ok) return { kind: "denied" };

    const data = await backendRes.json();
    return data.mfaRequired === true
      ? { kind: "mfa", accessToken: data.accessToken }
      : { kind: "granted", accessToken: data.accessToken };
  } catch (error) {
    console.error("Failed to reach backend admin-google-login endpoint:", error);
    return { kind: "denied" };
  }
}

function applyAdminGrant(response: NextResponse, grant: AdminGrant) {
  if (grant.kind === "granted") setAdminSessionCookie(response, grant.accessToken);
  if (grant.kind === "mfa") setAdminMfaPendingCookie(response, grant.accessToken);
}

const adminVerifyPath = (next: string) =>
  `/login-admin-ifa/verify?next=${encodeURIComponent(next)}`;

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
    // Never log `code`/`state` themselves — short-lived secrets, not useful
    // to see the value of anyway. `oauthError` is Google's own error code
    // (e.g. "access_denied" from the user cancelling), safe to log as-is.
    console.error("Google OAuth callback missing required params:", {
      oauthError,
      hasCode: !!code,
      hasState: !!stateParam,
    });
    return redirectTo("/?login_error=google");
  }

  const state = await verifyOAuthState(stateParam);
  if (!state || !stateCookie || state.nonce !== stateCookie) {
    console.error("Google OAuth state verification failed:", {
      stateVerified: !!state,
      hasStateCookie: !!stateCookie,
      // Only meaningful once both sides exist — otherwise this would just
      // restate hasStateCookie/stateVerified.
      nonceMismatch: !!state && !!stateCookie && state.nonce !== stateCookie,
    });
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
    const grant = await requestAdminGrant(request, idToken);
    if (grant.kind === "denied") {
      return redirectTo(deniedDestination);
    }
    const response = clearOAuthStateCookie(
      NextResponse.redirect(
        new URL(
          grant.kind === "mfa" ? adminVerifyPath(state.redirectTo) : state.redirectTo,
          publicOrigin,
        ),
      ),
    );
    applyAdminGrant(response, grant);
    // Only recorded once the backend has agreed this is the admin account, so
    // a stranger trying this button doesn't leave sessions behind. The owner
    // is exempt from *student* MFA, so a pending public session here would be
    // a bug — refuse rather than hand out an admin session next to one.
    const session = await openBackendSession(request, profile.email);
    if (!session || session.mfaRequired) return redirectTo(deniedDestination);
    await setUserSessionCookie(request, response, profile, idToken, session);
    return response;
  }

  // The site owner's own account always lands on the admin dashboard,
  // regardless of which public login link was clicked — there's no reason
  // to send them to the student dashboard flow or back to wherever they
  // started, since the admin session below makes /admin-ifa the actually
  // useful destination.
  const isOwnerAccount = isSuperAdminEmail(profile.email);
  const session = await openBackendSession(request, profile.email);
  if (!session) return redirectTo(deniedDestination);

  const resolved = isOwnerAccount
    ? { destination: "/admin-ifa", locale: null }
    : await resolveRedirectDestination(profile.email, state.redirectTo);
  const { destination } = resolved;

  if (session.mfaRequired) {
    // Second factor first. No admin session is granted on this path, and
    // nothing else about the visit changes until the prompt is completed.
    const challenge = clearOAuthStateCookie(
      NextResponse.redirect(
        new URL(`/verifikasi-login?next=${encodeURIComponent(destination)}`, publicOrigin),
      ),
    );
    await setUserSessionCookie(request, challenge, profile, idToken, session);
    seedLocaleCookie(request, challenge, resolved.locale);
    return challenge;
  }

  // Best-effort: if this Google account is the site owner's, also grant an
  // admin session so they don't need a separate trip through
  // /login-admin-ifa. isSuperAdminEmail is the frontend's own check
  // (already used for the material-download gate) — reusing it here, rather
  // than re-reading ADMIN_EMAIL (a backend-only env var the frontend
  // process never had), is what actually lets every other login skip this
  // round-trip instead of silently never granting admin to anyone.
  const grant: AdminGrant = isOwnerAccount
    ? await requestAdminGrant(request, idToken)
    : { kind: "denied" };

  const response = clearOAuthStateCookie(
    NextResponse.redirect(
      new URL(grant.kind === "mfa" ? adminVerifyPath(destination) : destination, publicOrigin),
    ),
  );
  await setUserSessionCookie(request, response, profile, idToken, session);
  applyAdminGrant(response, grant);
  seedLocaleCookie(request, response, resolved.locale);
  return response;
}
