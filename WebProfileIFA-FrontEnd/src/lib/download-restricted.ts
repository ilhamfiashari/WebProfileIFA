import "server-only";
import { getPublicOrigin } from "@/lib/sameOrigin";
import type { NextRequest } from "next/server";

export const DOWNLOAD_RESTRICTED_PARAM = "download";
export const DOWNLOAD_RESTRICTED_VALUE = "restricted";

/**
 * Answer a download request from an account that isn't allowed to download.
 * A bare text 403 is a dead end in the browser, so send the visitor back to
 * the page they came from (same-origin Referer, else `fallbackPath`) with a
 * flag that makes the page open the "download restricted" dialog. With
 * neither, fall back to the plain 403 so API-style callers still get a status.
 */
export function downloadRestrictedResponse(
  request: NextRequest,
  message: string,
  fallbackPath?: string,
): Response {
  const origin = getPublicOrigin(request);
  let target: URL | null = null;

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const url = new URL(referer);
      if (url.origin === origin) target = url;
    } catch {
      // malformed Referer — use the fallback
    }
  }
  if (!target && fallbackPath) target = new URL(fallbackPath, origin);
  if (!target) return new Response(message, { status: 403 });

  target.searchParams.set(DOWNLOAD_RESTRICTED_PARAM, DOWNLOAD_RESTRICTED_VALUE);
  return Response.redirect(target, 303);
}
