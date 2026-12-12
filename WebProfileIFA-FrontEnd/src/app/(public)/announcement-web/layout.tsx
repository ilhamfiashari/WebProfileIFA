import { LocaleProvider } from "@/i18n/client";
import { getLocale } from "@/i18n/server";
import { LocaleSwitcher } from "../_components/common/locale-switcher";
import { ModeToggle } from "../_components/common/mode-toggle";

// Deliberately not under the (root) group: this page must not offer the
// main site nav or the login/account menu as an escape hatch before the
// student acknowledges it. Only the language and light/dark toggles are kept.
export default async function AnnouncementWebLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <LocaleProvider locale={locale}>
      <div className="flex min-h-screen flex-col">
        <header className="flex items-center justify-end gap-3 p-4 sm:p-6">
          <LocaleSwitcher />
          <ModeToggle />
        </header>
        <main className="container flex-1 pb-12">{children}</main>
      </div>
    </LocaleProvider>
  );
}
