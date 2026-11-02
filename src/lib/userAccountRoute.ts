import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import { isTrustedMutation } from "./sameOrigin";
import { callUserAccount } from "./userAccountApi";
import { getCurrentSession, invalidateSessionChecks, readSessionCookie } from "./userSession";
import type { VerifiedSession } from "./userSessionToken";

// WebAuthn responses are a few KB at most; anything near this is not one.
const MAX_BODY_BYTES = 32 * 1024;

// Ids are interpolated into a backend URL path, so they're constrained to
// what our own ids look like and can never carry "../" or a query string.
const ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
export function isValidId(value: string): boolean {
  return ID_PATTERN.test(value);
}

type RouteOptions = {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Path under /user-account on the backend. */
  path: string;
  /**
   * 'active': needs a fully signed-in visitor.
   * 'any':    a verified cookie is enough, including a login that is still on
   *           the MFA prompt — the backend applies the real rule.
   */
  session: "active" | "any";
  /** Forward the JSON request body. */
  body?: boolean;
  /** Runs on success before responding, e.g. to re-issue the session cookie. */
  onSuccess?: (
    context: { session: VerifiedSession | null; data: unknown },
    response: NextResponse,
  ) => Promise<void> | void;
  /** Serve the JSON as a file download with this name. */
  downloadAs?: () => string;
  /** Drop cached session checks afterwards (anything that revokes a login). */
  invalidatesSessions?: boolean;
};

const NO_STORE = { "Cache-Control": "no-store" };

function errorResponse(message: string, status: number, extra: object = {}) {
  return NextResponse.json({ message, ...extra }, { status, headers: NO_STORE });
}

/**
 * The one way a browser reaches the backend's account-security API. Every
 * route built on it gets the same guarantees: cross-site requests are refused,
 * the acting email comes only from the verified session cookie, the body is
 * size-capped, and only the backend's own message/code is passed back on
 * failure (never a stack trace or internal detail).
 */
export async function userAccountRoute(request: NextRequest, options: RouteOptions) {
  if (options.method !== "GET" && !isTrustedMutation(request)) {
    return errorResponse("Forbidden", 403);
  }

  let session: VerifiedSession | null;
  let identity: { email: string; sid: string };
  if (options.session === "active") {
    const current = await getCurrentSession();
    if (!current) return errorResponse("Login dulu dengan akun Google kamu.", 401);
    identity = { email: current.user.email, sid: current.sid };
    session = null;
  } else {
    session = await readSessionCookie();
    if (!session) return errorResponse("Sesi tidak valid. Silakan login ulang.", 401);
    identity = { email: session.user.email, sid: session.sid };
  }

  let body: unknown;
  if (options.body) {
    const declared = Number(request.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      return errorResponse("Permintaan terlalu besar.", 413);
    }
    const raw = await request.text().catch(() => "");
    if (raw.length > MAX_BODY_BYTES) return errorResponse("Permintaan terlalu besar.", 413);
    try {
      body = JSON.parse(raw);
    } catch {
      return errorResponse("Data tidak valid.", 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return errorResponse("Data tidak valid.", 400);
    }
  }

  const result = await callUserAccount<Record<string, unknown> | unknown[] | null>(options.path, {
    identity,
    method: options.method,
    body,
    request,
  });

  if (!result.ok) {
    const failure = (result.data ?? {}) as Record<string, unknown>;
    // 5xx detail stays in the server log; the visitor gets a plain message.
    const message =
      result.status >= 500
        ? "Terjadi kesalahan di server. Coba lagi beberapa saat."
        : typeof failure.message === "string"
          ? failure.message
          : "Permintaan gagal.";
    return errorResponse(message, result.status, {
      ...(typeof failure.code === "string" ? { code: failure.code } : {}),
      ...(typeof failure.retryAfterSeconds === "number"
        ? { retryAfterSeconds: failure.retryAfterSeconds }
        : {}),
      // STEP_UP_REQUIRED lists which halves of the verification are missing.
      ...(Array.isArray(failure.need)
        ? {
            need: failure.need.filter((part): part is string => typeof part === "string"),
          }
        : {}),
    });
  }

  const headers: Record<string, string> = { ...NO_STORE };
  if (options.downloadAs) {
    headers["Content-Disposition"] = `attachment; filename="${options.downloadAs()}"`;
  }
  const response = NextResponse.json(result.data ?? { success: true }, {
    status: result.status,
    headers,
  });

  if (options.invalidatesSessions) invalidateSessionChecks();
  if (options.onSuccess) await options.onSuccess({ session, data: result.data }, response);
  return response;
}
