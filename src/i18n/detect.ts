import { LOCALE_COOKIE, type Locale } from "./config";

/** Client-side counterpart of getLocale(): the chosen cookie, else the
 * browser's language. For screens that render outside the server's locale
 * handoff (error boundaries). */
export function detectLocale(): Locale {
  const chosen = document.cookie.match(
    new RegExp(`(?:^|; )${LOCALE_COOKIE}=(en|id)`),
  )?.[1];
  if (chosen === "en" || chosen === "id") return chosen;
  return navigator.language?.toLowerCase().startsWith("id") ? "id" : "en";
}
