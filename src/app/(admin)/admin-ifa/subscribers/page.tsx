import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import {
  getBlogNewsletterSettingsAdmin,
  getBlogSubscribersOverview,
  getCookieConsentSettingsAdmin,
} from "@/lib/adminApi";
import { getAdminToken, requireAdminUser } from "@/lib/adminAuth";
import { SubscribersWorkspace } from "./SubscribersWorkspace";

export default async function AdminSubscribersPage() {
  const { t } = await getT();
  await requireAdminUser();
  const token = (await getAdminToken()) ?? "";

  const [overview, newsletterSettings, cookieConsentSettings] = await Promise.all([
    getBlogSubscribersOverview(token),
    getBlogNewsletterSettingsAdmin(token),
    getCookieConsentSettingsAdmin(token),
  ]);

  if (!overview) {
    return (
      <div className="flex flex-col gap-6">
        <AdminPageHeader title={<>{t("Subscriber Blog")}</>} />
        <p className="rounded-xl border border-error-500 bg-error-50 px-4 py-3 text-sm text-error-600 dark:bg-error-500/15">
          {t("Data subscriber blog gagal dimuat. Muat ulang halaman untuk mencoba lagi.")}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Subscriber Blog")}</>} />
      <SubscribersWorkspace
        initialOverview={overview}
        initialNewsletter={newsletterSettings}
        initialCookieConsent={cookieConsentSettings}
      />
    </div>
  );
}
