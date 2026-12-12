import "server-only";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, ADMIN_MFA_COOKIE, setAdminSessionCookie } from "./adminAuth";
import { clientIpHeaders, clientUserAgentHeader } from "./clientIp";
import { issueOwnerPublicSession } from "./ownerPublicSession";
import { isTrustedMutation } from "./sameOrigin";

const API_URL = process.env.API_URL || "http://localhost:3000/api";
const MAX_BODY_BYTES = 32 * 1024;
const NO_STORE = { "Cache-Control": "no-store" };

type Options = {
  method: "GET" | "POST";
  /** Path under /admin-security on the backend. */
  path: string;
  body?: boolean;
  /** Verify endpoints: on a completed *login*, promote the pending cookie. */
  completesLogin?: boolean;
};

function fail(message: string, status: number, extra: object = {}) {
  return NextResponse.json({ message, ...extra }, { status, headers: NO_STORE });
}

/**
 * The BFF side of the admin MFA prompt. The prompt runs with either the
 * pending-login cookie (signing in) or the normal admin cookie (verifying
 * again before changing MFA settings); the backend tells the two apart from
 * the session's own state, so this only has to pick a token and pass it on.
 */
export async function adminMfaRoute(request: NextRequest, options: Options) {
  if (options.method !== "GET" && !isTrustedMutation(request)) {
    return fail("Forbidden", 403);
  }

  const store = await cookies();
  const pendingToken = store.get(ADMIN_MFA_COOKIE)?.value;
  const token = pendingToken ?? store.get(ADMIN_COOKIE)?.value;
  if (!token) return fail("Not authenticated", 401);

  let body: string | undefined;
  if (options.body) {
    const raw = await request.text().catch(() => "");
    if (raw.length > MAX_BODY_BYTES) return fail("Request too large.", 413);
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    } catch {
      return fail("Invalid data.", 400);
    }
    body = raw;
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}/admin-security${options.path}`, {
      method: options.method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...clientIpHeaders(request),
        ...clientUserAgentHeader(request),
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error(`Admin MFA request to ${options.path} failed:`, error);
    return fail("Could not reach the server", 502);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const failure = (data ?? {}) as Record<string, unknown>;
    return fail(
      res.status >= 500
        ? "Something went wrong on the server. Try again shortly."
        : typeof failure.message === "string"
          ? failure.message
          : "Request failed.",
      res.status,
      {
        ...(typeof failure.code === "string" ? { code: failure.code } : {}),
        ...(typeof failure.retryAfterSeconds === "number"
          ? { retryAfterSeconds: failure.retryAfterSeconds }
          : {}),
      },
    );
  }

  const response = NextResponse.json(data ?? { success: true }, {
    status: res.status,
    headers: NO_STORE,
  });

  // A completed login: the same JWT that was parked in the pending cookie
  // becomes the real admin session (the backend has already activated its
  // session row), and the pending cookie is dropped.
  if (options.completesLogin && pendingToken && data?.purpose === "login") {
    setAdminSessionCookie(response, pendingToken);
    response.cookies.set(ADMIN_MFA_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    await issueOwnerPublicSession(request, response);
  }
  return response;
}
