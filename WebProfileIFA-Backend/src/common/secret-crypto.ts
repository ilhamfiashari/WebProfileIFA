import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from 'crypto';

/**
 * Encrypts small admin/student secrets (the Perwalian chatbot's LLM API key;
 * an account's TOTP secret) before they're stored in the database, using a
 * key derived from JWT_SECRET so no separate secret needs to be provisioned.
 * This is at-rest protection against someone reading the SQLite file
 * directly, not a defense against a compromised backend process — the
 * process can always decrypt what it encrypted.
 */
const ALGO = 'aes-256-gcm';
const DEFAULT_PURPOSE = 'perwalian-chat-secret-v1';

function deriveKey(purpose: string): Buffer {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET must be set to encrypt/decrypt stored secrets');
  }
  // scrypt with a fixed, non-secret salt: the goal is a well-distributed
  // 32-byte key from an arbitrary-length passphrase, not password hashing.
  // `purpose` only separates keys between callers (so a bug in one can't
  // cross-decrypt another's ciphertext) — it has no secrecy of its own.
  return scryptSync(secret, purpose, 32);
}

/** Returns `iv:authTag:ciphertext`, each base64, so it's one plain string column. */
export function encryptSecret(
  plaintext: string,
  purpose: string = DEFAULT_PURPOSE,
): string {
  const key = deriveKey(purpose);
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return [iv, authTag, ciphertext]
    .map((buf) => buf.toString('base64'))
    .join(':');
}

export function decryptSecret(
  stored: string,
  purpose: string = DEFAULT_PURPOSE,
): string {
  const [ivB64, tagB64, dataB64] = stored.split(':');
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error('Malformed encrypted secret');
  }
  const key = deriveKey(purpose);
  const decipher = createDecipheriv(ALGO, key, Buffer.from(ivB64, 'base64'), {
    authTagLength: 16,
  });
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}
