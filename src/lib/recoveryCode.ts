// Shared by both sides' recovery-code inputs. Mirrors the backend's
// `normalizeRecoveryCode`: ten characters from this alphabet (no 0/O/1/I/L/U),
// shown as XXXXX-XXXXX.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const GROUP = 5;
export const RECOVERY_CODE_LENGTH = GROUP * 2;

/** Uppercased, with everything that is not a code character (dash, spaces, typos) dropped. */
export function recoveryCodeChars(input: string): string {
  let out = "";
  for (const ch of input.toUpperCase()) {
    if (ALPHABET.includes(ch)) out += ch;
  }
  return out.slice(0, RECOVERY_CODE_LENGTH);
}

/**
 * What the field shows for what was typed or pasted. The dash goes in as the
 * fifth character is typed (`growing`), but not when the user is deleting, or
 * backspacing over the dash would just put it back.
 */
export function formatRecoveryCode(input: string, growing = true): string {
  const chars = recoveryCodeChars(input);
  if (chars.length > GROUP) return `${chars.slice(0, GROUP)}-${chars.slice(GROUP)}`;
  return chars.length === GROUP && growing ? `${chars}-` : chars;
}

export function isCompleteRecoveryCode(input: string): boolean {
  return recoveryCodeChars(input).length === RECOVERY_CODE_LENGTH;
}

export const RECOVERY_CODE_PLACEHOLDER = "XXXXX-XXXXX";
