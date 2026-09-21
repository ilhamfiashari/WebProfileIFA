import "server-only";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, type Locale, normalizeLocale } from "./config";
import { type TFunction, createT } from "./translate";

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return normalizeLocale(store.get(LOCALE_COOKIE)?.value);
}

/** For Server Components: `const { t, locale } = await getT();` */
export async function getT(): Promise<{ t: TFunction; locale: Locale }> {
  const locale = await getLocale();
  return { t: createT(locale), locale };
}
