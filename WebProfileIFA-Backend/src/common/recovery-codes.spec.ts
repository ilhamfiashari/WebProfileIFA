import {
  RECOVERY_CODE_COUNT,
  generateRecoveryCodes,
  normalizeRecoveryCode,
  recoveryCodeDigest,
} from './recovery-codes';

const CODE_RE = /^[2-9A-HJKMNP-TV-Z]{5}-[2-9A-HJKMNP-TV-Z]{5}$/;

describe('recovery-codes', () => {
  const originalSecret = process.env.INTERNAL_API_SECRET;

  beforeAll(() => {
    process.env.INTERNAL_API_SECRET =
      'recovery-codes-spec-secret-0123456789abcdef';
  });

  afterAll(() => {
    if (originalSecret === undefined) delete process.env.INTERNAL_API_SECRET;
    else process.env.INTERNAL_API_SECRET = originalSecret;
  });

  it('generates 10 unique codes matching the XXXXX-XXXXX alphabet', () => {
    const codes = generateRecoveryCodes();
    expect(RECOVERY_CODE_COUNT).toBe(10);
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const code of codes) expect(code).toMatch(CODE_RE);
  });

  it('honours an explicit count', () => {
    expect(generateRecoveryCodes(3)).toHaveLength(3);
  });

  it('normalizes case, whitespace and the dash', () => {
    expect(normalizeRecoveryCode('abcde fghjk')).toBe('ABCDEFGHJK');
    expect(normalizeRecoveryCode('ABCDE-FGHJK')).toBe('ABCDEFGHJK');
    expect(normalizeRecoveryCode(' abcdefghjk ')).toBe('ABCDEFGHJK');
  });

  it('rejects wrong length and characters outside the alphabet', () => {
    expect(normalizeRecoveryCode('')).toBeNull();
    expect(normalizeRecoveryCode('ABCDE-FGHJ')).toBeNull();
    expect(normalizeRecoveryCode('ABCDE-FGHJKM')).toBeNull();
    for (const bad of ['O', '0', '1', 'I', 'L', 'U']) {
      expect(normalizeRecoveryCode(`ABCD${bad}-FGHJK`)).toBeNull();
    }
  });

  it('round-trips a generated code through normalize', () => {
    for (const code of generateRecoveryCodes()) {
      expect(normalizeRecoveryCode(code)).toBe(code.replace('-', ''));
    }
  });

  it('digests to stable hex that differs per namespace and per owner', () => {
    const a = recoveryCodeDigest('admin', 'owner-1', 'ABCDEFGHJK');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(recoveryCodeDigest('admin', 'owner-1', 'ABCDEFGHJK')).toBe(a);
    expect(recoveryCodeDigest('user', 'owner-1', 'ABCDEFGHJK')).not.toBe(a);
    expect(recoveryCodeDigest('admin', 'owner-2', 'ABCDEFGHJK')).not.toBe(a);
    expect(recoveryCodeDigest('admin', 'owner-1', 'ABCDEFGHJM')).not.toBe(a);
  });
});
