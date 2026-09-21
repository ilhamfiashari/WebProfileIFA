import { type Locale } from "./config";
import { EN, ID } from "./dictionary";

// Source text is Indonesian, and *is* the key: `t("Riwayat Bimbingan")`. The
// English dictionary maps that exact sentence to its translation, and
// scripts/check-i18n.mjs fails the build if a used sentence has no entry, so
// nothing is silently left untranslated. Keys may contain `{name}` slots.

export type Vars = Record<string, string | number>;

function fill(template: string, vars: Record<string, string | number | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    vars[name] === undefined ? whole : String(vars[name]),
  );
}

// Messages that carry runtime values — e.g. the backend's "Tunggu 30 detik…" —
// can't be looked up exactly. Every dictionary key with a `{slot}` doubles as a
// pattern, so the same entry translates both `t("Halo {name}", …)` calls and
// an already-interpolated string that arrives from the server.
type Pattern = { regex: RegExp; key: string };
const patternCache = new Map<Locale, Pattern[]>();

// Indonesian is the source language of the student dashboard, English of the
// public site. Each locale therefore has its own dictionary (EN maps
// Indonesian sentences to English, ID maps English sentences to Indonesian);
// a sentence with no entry is shown as written.
const dictionaryFor = (locale: Locale): Record<string, string> => (locale === "en" ? EN : ID);

function getPatterns(locale: Locale): Pattern[] {
  const cached = patternCache.get(locale);
  if (cached) return cached;
  const dictionary = dictionaryFor(locale);
  const patterns = Object.keys(dictionary)
    .filter((key) => key.includes("{"))
    .map((key) => {
      const source = key
        .split(/(\{\w+\})/)
        .map((part) => {
          const slot = /^\{(\w+)\}$/.exec(part);
          return slot ? `(?<${slot[1]}>[\\s\\S]+?)` : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        })
        .join("");
      return { regex: new RegExp(`^${source}$`), key };
    })
    // Most specific (longest literal text) first, so a generic pattern never
    // shadows a longer one.
    .sort((a, b) => b.key.replace(/\{\w+\}/g, "").length - a.key.replace(/\{\w+\}/g, "").length);
  patternCache.set(locale, patterns);
  return patterns;
}

export function translate(locale: Locale, source: string, vars?: Vars): string {
  const dictionary = dictionaryFor(locale);
  const exact = dictionary[source];
  if (exact !== undefined) return vars ? fill(exact, vars) : exact;

  for (const { regex, key } of getPatterns(locale)) {
    const match = regex.exec(source);
    if (match?.groups) {
      // Nested translation for slots that are themselves known sentences
      // (statuses, chapter names, ...).
      const groups = Object.fromEntries(
        Object.entries(match.groups).map(([name, value]) => [name, dictionary[value] ?? value]),
      );
      return fill(dictionary[key], groups);
    }
  }
  return vars ? fill(source, vars) : source;
}

export type TFunction = (source: string, vars?: Vars) => string;

export function createT(locale: Locale): TFunction {
  return (source, vars) => translate(locale, source, vars);
}

/**
 * Marks a sentence as translatable at a place where no `t` exists yet (module
 * level constants). It returns the text unchanged; the component that renders
 * it must still pass it through `t()`. scripts/check-i18n.mjs treats every
 * `msg("…")` as a key that needs an English entry.
 */
export const msg = (source: string): string => source;
