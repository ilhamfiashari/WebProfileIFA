import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

/**
 * Time-based one-time passwords (RFC 6238, built on the HOTP of RFC 4226) —
 * "Aplikasi Authenticator" (Google Authenticator, Microsoft Authenticator,
 * Authy, …) as an MFA method, for both the admin panel and the student
 * dashboard. Implemented directly on Node's `crypto` (HMAC-SHA1) rather than
 * an added dependency: the algorithm is a page of RFC text and the test
 * vectors below (RFC 6238 Appendix B) are what actually proves it's right.
 */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
/** 160 bits — the size every authenticator app and RFC 6238 itself expects. */
const TOTP_SECRET_BYTES = 20;
const DIGIT_MODULUS = 10 ** TOTP_DIGITS;

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** A fresh random secret, base32 so it's both QR-encodable and typeable. */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(TOTP_SECRET_BYTES));
}

/** The `otpauth://` URI authenticator apps scan from a QR code. */
export function totpUri(
  secret: string,
  accountLabel: string,
  issuer: string,
): string {
  const label = `${issuer}:${accountLabel}`;
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_STEP_SECONDS),
  });
  return `otpauth://totp/${encodeURIComponent(label)}?${params.toString()}`;
}

/** RFC 4226 HOTP: an HMAC-SHA1 of the counter, dynamically truncated. */
function hotp(secretBytes: Buffer, counter: number): string {
  const counterBytes = Buffer.alloc(8);
  // `counter` is a step count (time / 30s); it won't approach 2^53 within
  // this universe's lifetime, so splitting it across two 32-bit halves with
  // ordinary arithmetic (no BigInt) is exact.
  counterBytes.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  counterBytes.writeUInt32BE(counter >>> 0, 4);

  const hmac = createHmac('sha1', secretBytes).update(counterBytes).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return (binary % DIGIT_MODULUS).toString().padStart(TOTP_DIGITS, '0');
}

export function currentTotpStep(at: number = Date.now()): number {
  return Math.floor(at / 1000 / TOTP_STEP_SECONDS);
}

/** The code a correctly-set-up authenticator app would be showing right now
 * for `secret` — used by setup/confirm's own tests to stand in for "a human
 * typed in what their phone displayed", without reaching into `hotp`. */
export function currentTotpCode(
  secret: string,
  at: number = Date.now(),
): string {
  return hotp(base32Decode(secret), currentTotpStep(at));
}

/**
 * Checks a 6-digit code against the steps from `at` (default: now) out to
 * ±`window` steps either side (default 1 — a ±30s allowance for clock
 * drift between the phone and this server). Returns the exact step that
 * matched (the caller uses it to refuse reusing the same code twice), or
 * null.
 */
export function verifyTotp(
  secret: string,
  token: string,
  opts: { at?: number; window?: number } = {},
): number | null {
  if (!/^\d{6}$/.test(token)) return null;
  const secretBytes = base32Decode(secret);
  if (secretBytes.length === 0) return null;

  const step = currentTotpStep(opts.at);
  const window = opts.window ?? 1;
  for (let drift = -window; drift <= window; drift++) {
    const candidate = Buffer.from(hotp(secretBytes, step + drift));
    const given = Buffer.from(token);
    if (
      candidate.length === given.length &&
      timingSafeEqual(candidate, given)
    ) {
      return step + drift;
    }
  }
  return null;
}
