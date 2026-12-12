// Visitor accessibility preferences. They live only in this browser
// (localStorage) and are applied as data-* attributes on <html>; the matching
// rules are plain CSS in accessibility.css. Nothing is sent to the server, and
// whatever is read back from storage is clamped to the known keys and ranges,
// so a tampered value can never inject anything — it just falls back to "off".

export type A11yKey =
  | "textSize"
  | "voice"
  | "saturation"
  | "contrast"
  | "hideImages"
  | "align"
  | "dyslexia"
  | "lineHeight"
  | "pauseMotion"
  | "cursor"
  | "spacing"
  | "underline"
  | "tooltips"
  | "focus";

export type A11yPrefs = Record<A11yKey, number>;

/** Inclusive [min, max] each preference may take. 0 always means "off". */
export const A11Y_RANGE: Record<A11yKey, readonly [number, number]> = {
  textSize: [-2, 4],
  voice: [0, 1],
  saturation: [0, 3],
  contrast: [0, 2],
  hideImages: [0, 1],
  align: [0, 4],
  dyslexia: [0, 1],
  lineHeight: [0, 3],
  pauseMotion: [0, 1],
  cursor: [0, 1],
  spacing: [0, 3],
  underline: [0, 1],
  tooltips: [0, 1],
  focus: [0, 1],
};

const KEYS = Object.keys(A11Y_RANGE) as A11yKey[];

export const A11Y_DEFAULTS: A11yPrefs = Object.fromEntries(
  KEYS.map((key) => [key, 0]),
) as A11yPrefs;

const STORAGE_KEY = "a11y-prefs";
const ATTR_PREFIX = "data-a11y-";

const kebab = (key: string) => key.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);

/** Clamps untrusted input (parsed JSON) into a valid preference set. */
export function sanitizePrefs(input: unknown): A11yPrefs {
  const prefs = { ...A11Y_DEFAULTS };
  if (!input || typeof input !== "object") return prefs;
  const source = input as Record<string, unknown>;
  for (const key of KEYS) {
    const value = source[key];
    const [min, max] = A11Y_RANGE[key];
    if (typeof value === "number" && Number.isInteger(value) && value >= min && value <= max) {
      prefs[key] = value;
    }
  }
  return prefs;
}

export function loadPrefs(): A11yPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizePrefs(JSON.parse(raw)) : { ...A11Y_DEFAULTS };
  } catch {
    // Blocked or cleared storage, or corrupted JSON: start from "everything off".
    return { ...A11Y_DEFAULTS };
  }
}

export function savePrefs(prefs: A11yPrefs): void {
  try {
    if (KEYS.every((key) => prefs[key] === 0)) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Private mode / quota: the setting still applies for this visit.
  }
}

export function applyPrefs(prefs: A11yPrefs): void {
  const root = document.documentElement;
  for (const key of KEYS) {
    const name = ATTR_PREFIX + kebab(key);
    if (prefs[key] === 0) root.removeAttribute(name);
    else root.setAttribute(name, String(prefs[key]));
  }
  if (prefs.pauseMotion) {
    for (const video of document.querySelectorAll("video")) video.pause();
  }
}

/** Leaves no trace on <html>, for when the menu unmounts (e.g. into /admin). */
export function clearAppliedPrefs(): void {
  const root = document.documentElement;
  for (const key of KEYS) root.removeAttribute(ATTR_PREFIX + kebab(key));
}
