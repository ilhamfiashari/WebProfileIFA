import { type Locale, intlTag } from "./config";

/** Shorthand so screens format dates in the reader's language, not a fixed one. */
export function formatDate(
  locale: Locale,
  value: string | number | Date,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(intlTag(locale), options).format(new Date(value));
}
