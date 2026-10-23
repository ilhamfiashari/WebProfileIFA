import { ADMIN_COOKIE } from "@/lib/adminCookie";
import { ENFORCE_NONCE_CSP, buildPageCsp, createNonce } from "@/lib/csp";
import { getPublicOrigin } from "@/lib/sameOrigin";
import {
  USER_SESSION_COOKIE,
  USER_SESSION_IDLE_SECONDS,
  signUserSessionToken,
  verifyUserSessionToken,
} from "@/lib/userSessionToken";
import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

type MaintenanceSettings = { enabled: boolean; adminBypass: boolean };

// Checked on every request, so a short in-memory cache keeps this from
// adding a backend round-trip to every single page load. Module-scope state
// is safe here specifically because Proxy runs the Node.js runtime for this
// app (not edge/distributed), the same single-process assumption the rest
// of this file already makes no exception for.
const MAINTENANCE_CACHE_MS = 10_000;
let maintenanceCache: { settings: MaintenanceSettings; fetchedAt: number } | null = null;

async function getMaintenanceSettingsCached(): Promise<MaintenanceSettings | null> {
  if (maintenanceCache && Date.now() - maintenanceCache.fetchedAt < MAINTENANCE_CACHE_MS) {
    return maintenanceCache.settings;
  }
  try {
    const res = await fetch(`${API_URL}/site-settings/maintenance`, { cache: "no-store" });
    if (!res.ok) return null;
    const settings = (await res.json()) as MaintenanceSettings;
    maintenanceCache = { settings, fetchedAt: Date.now() };
    return settings;
  } catch {
    // Fail open: a broken maintenance check must never take the whole site
    // down by itself.
    return null;
  }
}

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

  // Per-request CSP nonce. The policy is also placed on the *request* headers:
  // that is where Next.js reads the nonce from to stamp it onto its own
  // scripts while rendering. Pages are all rendered dynamically (the root
  // layout reads the locale cookie), so every response gets a fresh nonce.
  const nonce = createNonce();
  const csp = buildPageCsp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  // The nonce policy is enforced, or (stage 1 of the rollout) only reported.
  // The enforced legacy policy of stage 1 comes from next.config.mjs: if this
  // proxy set a nonce-less Content-Security-Policy on the response, Next.js
  // would no longer find the nonce and would stamp none onto its scripts.
  const applyCsp = (res: NextResponse) => {
    res.headers.set(
      ENFORCE_NONCE_CSP ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only",
      csp,
    );
  };

  // Admin login/panel and the public OAuth routes (also used by the admin's
  // own Google login) must always stay reachable — otherwise turning
  // maintenance mode on could lock the admin out of turning it back off.
  const isExemptFromMaintenance =
    pathname.startsWith("/admin-ifa") ||
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/login-admin-ifa") ||
    pathname.startsWith("/api/auth") ||
    // The maintenance screen needs these exact, public utility handlers for
    // its live window and language switch. Keep all other handlers gated.
    pathname === "/api/dashboard/weather" ||
    pathname === "/api/locale" ||
    pathname === "/maintenance";

  if (!isExemptFromMaintenance) {
    const maintenance = await getMaintenanceSettingsCached();
    if (maintenance?.enabled && !(maintenance.adminBypass && hasSession)) {
      const maintenanceResponse = NextResponse.rewrite(
        new URL("/maintenance", getPublicOrigin(request)),
        { request: { headers: requestHeaders } },
      );
      applyCsp(maintenanceResponse);
      return maintenanceResponse;
    }
  }

  if (pathname.startsWith("/admin-ifa") && !hasSession) {
    return NextResponse.redirect(new URL("/login-admin-ifa", getPublicOrigin(request)));
  }

  if (pathname === "/login-admin-ifa" && hasSession) {
    return NextResponse.redirect(new URL("/admin-ifa", getPublicOrigin(request)));
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  applyCsp(response);
  await refreshUserSession(request, response);
  return response;
}

export const config = {
  // Everything except static assets: the session can only be kept alive (or
  // expired) on requests the middleware actually sees.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/|templates/).*)"],
};
