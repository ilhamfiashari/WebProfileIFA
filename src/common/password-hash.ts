import * as argon2 from 'argon2';
import * as bcrypt from 'bcryptjs';

// OWASP-recommended Argon2id parameters for a resource-constrained server.
const ARGON2_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export function isLegacyBcryptHash(hash: string): boolean {
  return hash.startsWith('$2');
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  if (isLegacyBcryptHash(hash)) {
    return bcrypt.compare(password, hash);
  }
  return argon2.verify(hash, password);
}
