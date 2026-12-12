import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { PortalEntry, PortalGoogleLink } from "@/components/portal-entry/PortalEntry";
import styles from "@/components/portal-entry/PortalEntry.module.css";
import { getT } from "@/i18n/server";
import { getAdminUser } from "@/lib/adminAuth";
import { getCurrentUser, isSuperAdminEmail } from "@/lib/userSession";
import { getGeneralSiteSettings } from "@/utils/api";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Admin sign in"), robots: { index: false, follow: false } };
}

export default async function LoginAdminPage() {
  const { locale } = await getT();
  const adminUser = await getAdminUser();
  if (adminUser) redirect("/admin-ifa");

  const [currentUser, { logoUrl }] = await Promise.all([
    getCurrentUser(),
    getGeneralSiteSettings(),
  ]);
  const continueAsAdminEmail =
    currentUser && isSuperAdminEmail(currentUser.email) ? currentUser.email : null;

  return (
    <PortalEntry kind="admin" locale={locale} logoUrl={logoUrl} themeControl={<ThemeToggleButton />}>
      <Suspense fallback={null}>
        <LoginForm continueAsAdminEmail={continueAsAdminEmail} />
      </Suspense>
      <div className={styles.divider}>{locale === "en" ? "or" : "atau"}</div>
      <PortalGoogleLink href="/api/auth/google/login?intent=admin&redirect_to=/admin-ifa" locale={locale} secondary />
    </PortalEntry>
  );
}
