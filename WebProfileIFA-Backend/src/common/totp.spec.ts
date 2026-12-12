import {
  base32Decode,
  base32Encode,
  currentTotpCode,
  generateTotpSecret,
  totpUri,
  verifyTotp,
} from './totp';

// RFC 6238 Appendix B's test vectors are 8-digit SHA1 codes for the ASCII
// secret "12345678901234567890"; this project uses 6 digits, which is just
// the same truncated value's last 6 digits (`% 10^6`), so each expected
// value below is the RFC's own number with its first two digits dropped.
const RFC_SECRET = base32Encode(Buffer.from('12345678901234567890', 'ascii'));
const VECTORS: [number, string][] = [
  [59, '287082'],
  [1111111109, '081804'],
  [1111111111, '050471'],
  [1234567890, '005924'],
  [2000000000, '279037'],
];

describe('totp', () => {
  it('encodes and decodes base32 round-trip', () => {
    for (const input of [
      Buffer.from([]),
      Buffer.from([0]),
      Buffer.from('12345678901234567890', 'ascii'),
      Buffer.from('hello world, this is a longer buffer', 'utf8'),
    ]) {
      expect(base32Decode(base32Encode(input))).toEqual(input);
    }
  });

  it.each(VECTORS)(
    'matches RFC 6238 Appendix B at t=%i',
    (seconds, expected) => {
      expect(
        verifyTotp(RFC_SECRET, expected, { at: seconds * 1000, window: 0 }),
      ).not.toBeNull();
    },
  );

  it('rejects a code for the wrong step', () => {
    expect(
      verifyTotp(RFC_SECRET, '287082', { at: 1111111109 * 1000, window: 0 }),
    ).toBeNull();
  });

  it('accepts a code from one step back or forward (clock drift)', () => {
    // t=59 falls in step 1; its code should still verify evaluated at step 2.
    const oneStepLater = (59 + 30) * 1000;
    expect(
      verifyTotp(RFC_SECRET, '287082', { at: oneStepLater, window: 1 }),
    ).toBe(1);
  });

  it('refuses a code two steps away even with window 1', () => {
    const twoStepsLater = (59 + 60) * 1000;
    expect(
      verifyTotp(RFC_SECRET, '287082', { at: twoStepsLater, window: 1 }),
    ).toBeNull();
  });

  it('rejects malformed input without throwing', () => {
    expect(verifyTotp(RFC_SECRET, '12345')).toBeNull();
    expect(verifyTotp(RFC_SECRET, 'abcdef')).toBeNull();
    expect(verifyTotp('', '123456')).toBeNull();
  });

  it('currentTotpCode produces whatever verifyTotp accepts, round-trip', () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    const code = currentTotpCode(secret, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotp(secret, code, { at: now, window: 0 })).not.toBeNull();
  });

  it('builds a scannable otpauth:// URI with the secret, issuer and account', () => {
    const uri = totpUri(
      'JBSWY3DPEHPK3PXP',
      'alice@student.itera.ac.id',
      'WebProfileIFA',
    );
    expect(uri).toBe(
      'otpauth://totp/WebProfileIFA%3Aalice%40student.itera.ac.id?secret=JBSWY3DPEHPK3PXP&issuer=WebProfileIFA&algorithm=SHA1&digits=6&period=30',
    );
  });
});
