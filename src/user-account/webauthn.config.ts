export type WebAuthnConfig = {
  rpName: string;
  rpID: string;
  origin: string;
};

/**
 * The relying-party ID must be the site's registrable host and the origin its
 * exact origin, or browsers refuse the ceremony. Both derive from FRONTEND_URL
 * (already set per environment); the WEBAUTHN_* variables only exist for
 * setups where the two differ, e.g. an RP ID shared across subdomains.
 */
export function getWebAuthnConfig(): WebAuthnConfig {
  const frontendUrl =
    process.env.FRONTEND_URL?.trim() || 'http://localhost:3001';
  const parsed = new URL(frontendUrl);
  return {
    rpName: process.env.WEBAUTHN_RP_NAME?.trim() || 'Monitoring Bimbingan IFA',
    rpID: process.env.WEBAUTHN_RP_ID?.trim() || parsed.hostname,
    origin: process.env.WEBAUTHN_ORIGIN?.trim() || parsed.origin,
  };
}
