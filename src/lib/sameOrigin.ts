import "server-only";
import type { NextRequest } from "next/server";

/**
 * Fail closed for cookie-authenticated state changes. Modern browsers send an
 * Origin or Referer header; Sec-Fetch-Site provides an additional signal.
 */
export function isTrustedMutation(request: NextRequest): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;

  const expectedOrigin = request.nextUrl.origin;
  const origin = request.headers.get("origin");
  if (origin) return origin === expectedOrigin;

  const referer = request.headers.get("referer");
  if (!referer) return false;

  try {
    return new URL(referer).origin === expectedOrigin;
  } catch {
    return false;
  }
}
