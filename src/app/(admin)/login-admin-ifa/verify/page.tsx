import { ThemeToggleButton } from "@/components/common/ThemeToggleButton";
import { PortalEntry } from "@/components/portal-entry/PortalEntry";
import { getT } from "@/i18n/server";
import { getAdminMfaToken } from "@/lib/adminAuth";
import { sanitizeRedirectPath } from "@/lib/googleOAuth";
import { getGeneralSiteSettings } from "@/utils/api";
import { redirect } from "next/navigation";
import { VerifyForm } from "./VerifyForm";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Verify sign in"), robots: { index: false, follow: false } };
}

type Challenge = {
  state: string;
  method: "none" | "email_otp" | "passkey" | "totp";
  maskedEmail: string;
};

export default async function AdminVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { t, locale } = await getT();
  // No half-finished login (never started, expired, or already completed).
  const token = await getAdminMfaToken();
  if (!token) redirect("/login-admin-ifa");

  let challenge: Challenge | null = null;
  try {
    const res = await fetch(`${API_URL}/admin-security/mfa/challenge`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (res.ok) challenge = (await res.json()) as Challenge;
  } catch (error) {
    console.error("Failed to load the admin MFA challenge:", error);
  }
  if (!challenge || challenge.state !== "mfa_pending" || challenge.method === "none") {
    redirect("/login-admin-ifa");
  }

  const { next } = await searchParams;
  const destination = sanitizeRedirectPath(next ?? null, "/admin-ifa", "/admin-ifa");
  const { logoUrl } = await getGeneralSiteSettings();

  return (
    <PortalEntry
      kind="admin"
      locale={locale}
      logoUrl={logoUrl}
      themeControl={<ThemeToggleButton />}
      title={t("Verify it's you")}
      description={t("One more step to finish signing in to the admin panel.")}
    >
      <VerifyForm
        method={challenge.method}
        maskedEmail={challenge.maskedEmail}
        destination={destination}
      />
    </PortalEntry>
  );
}
