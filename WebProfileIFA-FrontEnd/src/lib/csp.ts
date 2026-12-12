const isProd = process.env.NODE_ENV === "production";

/** A fresh, unguessable value per request (Web Crypto, so it works in any runtime). */
export function createNonce(): string {
  return btoa(crypto.randomUUID());
}

/**
 * Content-Security-Policy for pages and route handlers served by Next.js.
 *
 * Scripts are nonce-based: Next.js stamps the nonce from this header onto its
 * own framework/hydration scripts, and 'strict-dynamic' lets those trusted
 * scripts load the rest. An injected <script> (the XSS case) carries no nonce
 * and is refused, which is the point of dropping 'unsafe-inline' for scripts.
 * 'self' stays only as the fallback for browsers that predate 'strict-dynamic'.
 *
 * style-src keeps 'unsafe-inline' on purpose: the UI sets inline style
 * attributes (chart widths, Radix/floating positioning), and attributes cannot
 * carry a nonce. Injected CSS is a far smaller risk than injected script.
 */
export function buildPageCsp(nonce: string): string {
  return buildCsp(
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isProd ? "" : " 'unsafe-eval'"}`,
  );
}

/**
 * Rollout switch. true: this nonce policy is the enforced
 * Content-Security-Policy (stage 2, live). false would send it only as
 * Content-Security-Policy-Report-Only; if you ever go back to that, the enforced
 * policy must come from next.config.mjs, not from the proxy: a nonce-less
 * Content-Security-Policy on the proxy's response makes Next.js stamp no nonce
 * onto its own scripts.
 */
export const ENFORCE_NONCE_CSP = true;

function buildCsp(scriptSrc: string): string {
  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    // Google's own avatar CDN, for OAuth profile photos (student/admin login).
    "img-src 'self' data: https://lh3.googleusercontent.com",
    "font-src 'self' data:",
    // Reverse geocoding runs in the browser only after geolocation permission.
    "connect-src 'self' https://api-bdc.io",
    // Public pages embed Google Calendar, the office location from Google Maps,
    // and YouTube videos inserted through the blog post editor. 'self' is for
    // the admin Perwalian chatbot's own PDF preview modal, which iframes one
    // of our own routes.
    "frame-src 'self' https://calendar.google.com https://www.google.com https://maps.google.com https://www.youtube-nocookie.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}
