import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { PortalEntry } from "@/components/portal-entry/PortalEntry";
import styles from "@/components/portal-entry/PortalEntry.module.css";
import { getT } from "@/i18n/server";
import { getAdminUser } from "@/lib/adminAuth";
import { getResetTokenCookie } from "@/lib/resetTokenCookie";
import { getGeneralSiteSettings } from "@/utils/api";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "./ResetPasswordForm";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Reset password"), robots: { index: false, follow: false } };
}

export default async function ResetPasswordPage() {
  const { t, locale } = await getT();
  const adminUser = await getAdminUser();
  if (adminUser) redirect("/admin-ifa");

  const token = await getResetTokenCookie();
  const { logoUrl } = await getGeneralSiteSettings();

  return (
    <PortalEntry
      kind="admin"
      locale={locale}
      logoUrl={logoUrl}
      themeControl={<ThemeToggleButton />}
      title={token ? t("Reset password") : t("Reset link invalid")}
      description={
        token
          ? t("Choose a new password.")
          : t("This reset link is invalid or has expired.")
      }
    >
      {token ? (
        <ResetPasswordForm />
      ) : (
        <Link href="/forgot-password" className={`${styles.action} ${styles.primary}`}>
          <span />
          <span>{t("Request a new one")}</span>
          <ArrowRight aria-hidden="true" />
        </Link>
      )}
    </PortalEntry>
  );
}
