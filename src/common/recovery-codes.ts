import { createHmac, randomInt } from 'crypto';
import { getServiceSecret } from '../user-account/user-service.guard';

export const RECOVERY_CODE_COUNT = 10;
/** 30 characters: no 0/O, 1/I/L or U, which are easy to misread or mistype. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const GROUP_LENGTH = 5;
const CODE_LENGTH = GROUP_LENGTH * 2;

function randomGroup(): string {
  let out = '';
  for (let i = 0; i < GROUP_LENGTH; i++) {
    out += ALPHABET[randomInt(ALPHABET.length)];
  }
  return out;
}

/** `count` distinct codes shaped XXXXX-XXXXX. */
export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  const codes = new Set<string>();
  while (codes.size < count) {
    codes.add(`${randomGroup()}-${randomGroup()}`);
  }
  return [...codes];
}

/** The 10 bare characters of a typed code, or null if it can't be one. */
export function normalizeRecoveryCode(input: string): string | null {
  const bare = input.toUpperCase().replace(/[\s-]/g, '');
  if (bare.length !== CODE_LENGTH) return null;
  for (const ch of bare) {
    if (!ALPHABET.includes(ch)) return null;
  }
  return bare;
}

/**
 * Keyed hash stored in place of the code. Scoped by namespace and owner so
 * the same code string never hashes the same for two accounts.
 */
export function recoveryCodeDigest(
  namespace: 'admin' | 'user',
  owner: string,
  normalized: string,
): string {
  return createHmac('sha256', getServiceSecret())
    .update(`${namespace}:${owner}:${normalized}`)
    .digest('hex');
}
