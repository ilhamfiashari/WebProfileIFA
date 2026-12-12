import "server-only";
import { SignJWT } from "jose";

// Must match the backend's user-service.guard.ts.
const ISSUER = "webprofileifa-frontend";
const AUDIENCE = "webprofileifa-user-api";
const MIN_SECRET_LENGTH = 32;

function getServiceKey(): Uint8Array {
  const secret = process.env.INTERNAL_API_SECRET?.trim();
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `INTERNAL_API_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters (same value as the backend)`,
    );
  }
  return new TextEncoder().encode(secret);
}

/**
 * A 30-second token vouching for one verified visitor, sent to the backend's
 * account-security endpoints. The backend trusts the email inside it because
 * only this server can produce a valid signature — not because the request
 * happened to arrive on localhost.
 */
export async function signServiceToken(identity: { email: string; sid?: string }): Promise<string> {
  return new SignJWT(identity.sid ? { sid: identity.sid } : {})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(identity.email.trim().toLowerCase())
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("30s")
    .sign(getServiceKey());
}
