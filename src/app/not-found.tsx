import NotFoundScreen from "@/components/error/NotFoundScreen";
import { LocaleProvider } from "@/i18n/client";
import { getLocale } from "@/i18n/server";

// Catches a URL that matches no route at all (outside every route group, so
// none of the app's Tailwind/theme CSS is guaranteed loaded here — the screen
// carries its own styles). Distinct from (public)/not-found.tsx, which only
// fires for a route that exists but throws notFound() (e.g. a hidden menu's
// page); both render the same screen so a hidden page looks nonexistent.
export default async function RootNotFound() {
  const locale = await getLocale();
  return (
    <LocaleProvider locale={locale}>
      <NotFoundScreen />
    </LocaleProvider>
  );
}
