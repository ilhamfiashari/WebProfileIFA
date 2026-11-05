import "server-only";
import { downloadRestrictedResponse } from "@/lib/download-restricted";
import {
  MATERIAL_CHECK_HEADER,
  MATERIAL_UNAVAILABLE_PARAM,
  type MaterialCheckReason,
  type MaterialCheckResult,
  type MaterialUnavailableReason,
} from "@/lib/material-check";
import { getPublicOrigin } from "@/lib/sameOrigin";
import type { NextRequest } from "next/server";

const NO_STORE = { "Cache-Control": "private, no-store" };

/** True for the "Buka Materi" link's pre-flight fetch (see MaterialFileLink). */
export function isMaterialCheck(request: NextRequest): boolean {
  return request.headers.has(MATERIAL_CHECK_HEADER);
}

/**
 * Check-mode answer: the same gates passed and the file is there. `download`
 * says the real request will answer with an attachment, so the link can
 * fetch it from the current page instead of leaving an empty tab behind.
 */
export function materialCheckOk(download: boolean): Response {
  return Response.json({ ok: true, download } satisfies MaterialCheckResult, {
    headers: NO_STORE,
  });
}

/** Check-mode answer for a failure. `message` is the same text the visitor would see anyway. */
export function materialCheckFailure(
  reason: MaterialCheckReason,
  status: number,
  message: string,
): Response {
  return Response.json({ ok: false, reason, message } satisfies MaterialCheckResult, {
    status,
    headers: NO_STORE,
  });
}

/**
 * An account that may not download at all: the pre-flight check gets JSON,
 * everything else the unchanged downloadRestrictedResponse.
 */
export function materialRestrictedResponse(
  request: NextRequest,
  message: string,
  fallbackPath?: string,
): Response {
  if (isMaterialCheck(request)) return materialCheckFailure("restricted", 403, message);
  return downloadRestrictedResponse(request, message, fallbackPath);
}

/**
 * Answer a material request that can't be served. The pre-flight check gets
 * JSON. A browser navigation (middle click, "open in new tab", no JS) would
 * otherwise land on a bare text page, so send it back to the course page it
 * came from (same-origin Referer under /courses, else `fallbackPath`) with
 * ?download=<reason>, which opens MaterialUnavailableDialog there — the same
 * approach as downloadRestrictedResponse. Anything else keeps the plain text
 * and status, so API-style callers still see what went wrong.
 */
export function materialUnavailableResponse(
  request: NextRequest,
  reason: MaterialUnavailableReason,
  status: number,
  message: string,
  fallbackPath = "/courses",
): Response {
  if (isMaterialCheck(request)) return materialCheckFailure(reason, status, message);

  const accept = request.headers.get("accept") || "";
  if (!accept.includes("text/html")) return new Response(message, { status });

  const origin = getPublicOrigin(request);
  let target: URL | null = null;
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const url = new URL(referer);
      // Only course pages mount the dialog; anywhere else (e.g. the admin
      // panel's preview link) the flag would be ignored, so use the fallback.
      if (url.origin === origin && url.pathname.startsWith("/courses")) target = url;
    } catch {
      // malformed Referer — use the fallback
    }
  }
  if (!target) target = new URL(fallbackPath, origin);

  target.searchParams.set(MATERIAL_UNAVAILABLE_PARAM, reason);
  return Response.redirect(target, 303);
}
