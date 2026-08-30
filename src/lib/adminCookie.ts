// The __Host- prefix prevents Domain scoping and requires Secure + Path=/ in
// production. Keep a non-prefixed name for plain-HTTP local development.
export const ADMIN_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-admin_session" : "admin_session";
