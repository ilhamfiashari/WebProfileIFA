import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { PortalEntry } from "@/components/portal-entry/PortalEntry";
import { getT } from "@/i18n/server";
import { getAdminUser } from "@/lib/adminAuth";
import { getGeneralSiteSettings } from "@/utils/api";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Forgot password"), robots: { index: false, follow: false } };
}

export default async function ForgotPasswordPage() {
  const { t, locale } = await getT();
  const adminUser = await getAdminUser();
  if (adminUser) redirect("/admin-ifa");
  const { logoUrl } = await getGeneralSiteSettings();

  return (
    <PortalEntry
      kind="admin"
      locale={locale}
      logoUrl={logoUrl}
      themeControl={<ThemeToggleButton />}
      title={t("Forgot password")}
      description={t("Enter the admin account email and we'll send a reset link.")}
    >
      <ForgotPasswordForm />
    </PortalEntry>
  );
}
