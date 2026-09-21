"use client";

import { type ReactNode, createContext, useContext, useEffect, useMemo } from "react";
import { DEFAULT_LOCALE, type Locale } from "./config";
import { type TFunction, createT } from "./translate";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/**
 * The server decides the language (cookie) and hands it down, so the first
 * render is already in the right language — no flash of the wrong one.
 */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

export function useT(): TFunction {
  const locale = useLocale();
  return useMemo(() => createT(locale), [locale]);
}
