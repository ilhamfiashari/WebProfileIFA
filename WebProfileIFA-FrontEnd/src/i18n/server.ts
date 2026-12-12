import "server-only";
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, type Locale, normalizeLocale } from "./config";
import { type TFunction, createT } from "./translate";

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  const chosen = store.get(LOCALE_COOKIE)?.value;
  if (chosen === "en" || chosen === "id") return chosen;

  // No choice made yet: follow the browser, so an English-speaking visitor
  // isn't shown Indonesian just because it is the default.
  const preferred = (await headers()).get("accept-language")?.split(",")[0]?.trim().toLowerCase();
  if (preferred?.startsWith("id") || preferred?.startsWith("in")) return "id";
  return preferred ? "en" : normalizeLocale(undefined);
}

/** For Server Components: `const { t, locale } = await getT();` */
export async function getT(): Promise<{ t: TFunction; locale: Locale }> {
  const locale = await getLocale();
  return { t: createT(locale), locale };
}
