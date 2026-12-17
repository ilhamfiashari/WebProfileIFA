import { PortalEntry } from "@/components/portal-entry/PortalEntry";
import { LocaleProvider } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { sanitizeRedirectPath } from "@/lib/googleOAuth";
import { getPendingMfaSession } from "@/lib/userSession";
import { getGeneralSiteSettings } from "@/utils/api";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ModeToggle } from "../_components/common/mode-toggle";
import { VerifyLoginPanel } from "./VerifyLoginPanel";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Verifikasi Login"), robots: { index: false, follow: false } };
}

// Reads the session cookie, so this is always rendered per request.
export default async function VerifikasiLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { t, locale } = await getT();
  const pending = await getPendingMfaSession();
  // Nothing to verify: no login in progress, or it already finished/expired.
  if (!pending) redirect("/");

  const { next } = await searchParams;
  const destination = sanitizeRedirectPath(next ?? null, "/dashboard-mahasiswa");
  const { logoUrl } = await getGeneralSiteSettings();
  const kind = destination.startsWith("/perwalian") ? "advising" : "supervision";

  return (
    <LocaleProvider locale={locale}>
      <PortalEntry
        kind={kind}
        locale={locale}
        logoUrl={logoUrl}
        themeControl={<ModeToggle />}
        title={t("Verifikasi Login")}
        description={`${t("Masuk sebagai")} ${pending.user.email}${t(". Satu langkah lagi untuk menyelesaikan login.")}`}
      >
        <VerifyLoginPanel
          method={pending.method}
          maskedEmail={pending.maskedEmail}
          destination={destination}
        />
      </PortalEntry>
    </LocaleProvider>
  );
}
