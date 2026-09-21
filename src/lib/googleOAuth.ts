import "server-only";
import { SignJWT, createRemoteJWKSet, jwtVerify } from "jose";

const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

const STATE_TTL_SECONDS = 5 * 60;

// Shared between the /api/auth/google/login and /api/auth/google/callback
// route handlers — kept here rather than exported from a route.ts file,
// since Next.js route handlers only allow a fixed set of exports.
export const OAUTH_STATE_COOKIE = "oauth_state";
export const OAUTH_STATE_MAX_AGE_SECONDS = STATE_TTL_SECONDS;

export type OAuthIntent = "user" | "admin";

export type OAuthState = {
  nonce: string;
  redirectTo: string;
  intent: OAuthIntent;
};

export type GoogleProfile = {
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} environment variable is not set`);
  return value;
}

function getStateSecretKey(): Uint8Array {
  return new TextEncoder().encode(requireEnv("USER_SESSION_SECRET"));
}

export function buildGoogleAuthorizationUrl(state: string): string {
  const url = new URL(GOOGLE_AUTH_ENDPOINT);
  url.searchParams.set("client_id", requireEnv("GOOGLE_OAUTH_CLIENT_ID"));
  url.searchParams.set("redirect_uri", requireEnv("GOOGLE_OAUTH_REDIRECT_URI"));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");
  url.searchParams.set("access_type", "online");
  return url.toString();
}

export async function signOAuthState(state: OAuthState): Promise<string> {
  return new SignJWT({ ...state })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${STATE_TTL_SECONDS}s`)
    .sign(getStateSecretKey());
}

export async function verifyOAuthState(token: string): Promise<OAuthState | null> {
  try {
    const { payload } = await jwtVerify(token, getStateSecretKey());
    if (
      typeof payload.nonce !== "string" ||
      typeof payload.redirectTo !== "string" ||
      (payload.intent !== "user" && payload.intent !== "admin")
    ) {
      return null;
    }
    return { nonce: payload.nonce, redirectTo: payload.redirectTo, intent: payload.intent };
  } catch {
    return null;
  }
}

export async function exchangeGoogleAuthorizationCode(code: string): Promise<{ idToken: string }> {
  const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: requireEnv("GOOGLE_OAUTH_CLIENT_ID"),
      client_secret: requireEnv("GOOGLE_OAUTH_CLIENT_SECRET"),
      code,
      redirect_uri: requireEnv("GOOGLE_OAUTH_REDIRECT_URI"),
      grant_type: "authorization_code",
    }),
  });

  if (!response.ok) {
    throw new Error(`Google token exchange failed with status ${response.status}`);
  }

  const data = (await response.json()) as { id_token?: string };
  if (!data.id_token) {
    throw new Error("Google token response did not include an id_token");
  }

  return { idToken: data.id_token };
}

let googleJwks: ReturnType<typeof createRemoteJWKSet> | undefined;
function getGoogleJwks() {
  if (!googleJwks) {
    googleJwks = createRemoteJWKSet(new URL(GOOGLE_JWKS_URL));
  }
  return googleJwks;
}

/** Verifies signature, issuer, audience and expiry against Google's own keys. */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile> {
  const { payload } = await jwtVerify(idToken, getGoogleJwks(), {
    issuer: GOOGLE_ISSUERS,
    audience: requireEnv("GOOGLE_OAUTH_CLIENT_ID"),
  });

  const email = typeof payload.email === "string" ? payload.email : null;
  if (!email) throw new Error("Google token did not include an email claim");

  return {
    email,
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === "string" ? payload.name : undefined,
    picture: typeof payload.picture === "string" ? payload.picture : undefined,
  };
}

/**
 * Keeps redirect_to from becoming an open redirect: must be a same-origin
 * relative path, and (for the admin intent) confined to /admin-ifa.
 */
export function sanitizeRedirectPath(
  raw: string | null,
  fallback: string,
  requiredPrefix?: string,
): string {
  if (!raw || raw.length > 2048) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || raw.includes("://")) {
    return fallback;
  }
  // Browsers and the URL parser silently drop tabs and newlines, so "/<TAB>/evil.example"
  // would become "//evil.example" — refuse anything that is not plain printable text.
  if (/[\u0000-\u0020\u007f-\u009f]/.test(raw)) return fallback;
  // Belt and braces: whatever the parser makes of it must stay on our own origin.
  try {
    const probe = new URL(raw, "https://redirect-check.invalid");
    if (probe.origin !== "https://redirect-check.invalid") return fallback;
  } catch {
    return fallback;
  }
  if (requiredPrefix && !raw.startsWith(requiredPrefix)) return fallback;
  return raw;
}
