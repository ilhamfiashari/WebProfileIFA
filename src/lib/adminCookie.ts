// The __Host- prefix prevents Domain scoping and requires Secure + Path=/ in
// production. Keep a non-prefixed name for plain-HTTP local development.
export const ADMIN_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-admin_session" : "admin_session";

// Holds the JWT of a login that has passed the password/Google step but still
// owes its second factor. Deliberately a different cookie from ADMIN_COOKIE:
// the panel, the proxy middleware and every /api/admin route key off the
// presence of ADMIN_COOKIE, so a half-finished login must never look like one.
export const ADMIN_MFA_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-admin_mfa" : "admin_mfa";

/** Mirrors the backend's MFA_PENDING_MS. */
export const ADMIN_MFA_PENDING_SECONDS = 10 * 60;
