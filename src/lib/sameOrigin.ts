import "server-only";
import type { NextRequest } from "next/server";

/**
 * Fail closed for cookie-authenticated state changes. Modern browsers send an
 * Origin or Referer header; Sec-Fetch-Site provides an additional signal.
 */
export function isTrustedMutation(request: NextRequest): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;

  // Next.js is bound to localhost behind Nginx in production, so nextUrl can
  // contain the internal `http` scheme. Reconstruct the public origin from
  // proxy headers set by our local reverse proxy before comparing it.
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const forwardedHost =
    request.headers.get("x-forwarded-host")?.split(",")[0].trim() || request.headers.get("host");

  let expectedOrigin = request.nextUrl.origin;
  if (forwardedHost && (forwardedProto === "http" || forwardedProto === "https")) {
    try {
      expectedOrigin = new URL(`${forwardedProto}://${forwardedHost}`).origin;
    } catch {
      return false;
    }
  }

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
