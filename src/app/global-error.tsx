"use client";

import ServerErrorScreen from "@/components/error/ServerErrorScreen";
import { LocaleProvider } from "@/i18n/client";
import { LOCALE_COOKIE, type Locale } from "@/i18n/config";

// Last resort: the root layout itself failed, so there is no <html>, no
// server-resolved locale and no provider. The language is read straight from
// the cookie (or the browser) instead.
function detectLocale(): Locale {
  if (typeof document === "undefined") return "id";
  const chosen = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=(en|id)`))?.[1];
  if (chosen === "en" || chosen === "id") return chosen;
  return navigator.language?.toLowerCase().startsWith("id") ? "id" : "en";
}

export default function GlobalError(props: { error: Error & { digest?: string }; reset: () => void }) {
  const locale = detectLocale();
  return (
    <html lang={locale}>
      <body style={{ margin: 0 }}>
        <LocaleProvider locale={locale}>
          <ServerErrorScreen {...props} />
        </LocaleProvider>
      </body>
    </html>
  );
}
