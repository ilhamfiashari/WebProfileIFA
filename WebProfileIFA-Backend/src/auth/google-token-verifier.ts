import { createRemoteJWKSet, jwtVerify } from 'jose';

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

// Cached across invocations so we don't refetch Google's JWKS on every login.
let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;
function getGoogleJwks() {
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(GOOGLE_JWKS_URL));
  }
  return jwks;
}

export type GoogleIdentity = {
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
};

/**
 * Verifies a Google-issued id_token's signature, issuer, audience and expiry
 * against Google's own published keys. Never trust an id_token's claims
 * without this — anyone can craft an unsigned-looking JWT with any email.
 */
export async function verifyGoogleIdToken(
  idToken: string,
): Promise<GoogleIdentity> {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  if (!clientId) {
    throw new Error('GOOGLE_OAUTH_CLIENT_ID environment variable is not set');
  }

  const { payload } = await jwtVerify(idToken, getGoogleJwks(), {
    issuer: GOOGLE_ISSUERS,
    audience: clientId,
  });

  const email = typeof payload.email === 'string' ? payload.email : null;
  if (!email) {
    throw new Error('Google token did not include an email claim');
  }

  return {
    email,
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === 'string' ? payload.name : undefined,
    picture: typeof payload.picture === 'string' ? payload.picture : undefined,
  };
}
