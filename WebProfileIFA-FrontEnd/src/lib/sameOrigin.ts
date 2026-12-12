import "server-only";
import type { NextRequest } from "next/server";

/**
 * Next.js is bound to localhost behind Nginx in production, so request.url /
 * request.nextUrl carry the internal origin. Reconstruct the public origin
 * from the proxy headers our reverse proxy sets, so absolute URLs built from
 * a request (redirects, origin checks) point at the public domain.
 */
export function getPublicOrigin(request: NextRequest): string {
  // Prefer the origin we configured ourselves. X-Forwarded-* are attacker-
  // controllable unless the proxy overwrites them, and this origin is what
  // isTrustedMutation() compares against — deriving it from a header the
  // caller can set would let that check be talked into passing.
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configuredUrl) {
    try {
      return new URL(configuredUrl).origin;
    } catch {
      // fall through to the header-derived origin below
    }
  }

  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const forwardedHost =
    request.headers.get("x-forwarded-host")?.split(",")[0].trim() || request.headers.get("host");

  if (forwardedHost && (forwardedProto === "http" || forwardedProto === "https")) {
    try {
      return new URL(`${forwardedProto}://${forwardedHost}`).origin;
    } catch {
      return request.nextUrl.origin;
    }
  }

  return request.nextUrl.origin;
}

/**
 * Fail closed for cookie-authenticated state changes. Modern browsers send an
 * Origin or Referer header; Sec-Fetch-Site provides an additional signal.
 */
export function isTrustedMutation(request: NextRequest): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;

  const expectedOrigin = getPublicOrigin(request);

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
