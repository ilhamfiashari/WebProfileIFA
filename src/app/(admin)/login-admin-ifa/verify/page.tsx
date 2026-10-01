import { LocaleSwitcher } from "@/app/(public)/_components/common/locale-switcher";
import GridShape from "@/components/common/GridShape";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import { getAdminMfaToken } from "@/lib/adminAuth";
import { sanitizeRedirectPath } from "@/lib/googleOAuth";
import { getGeneralSiteSettings } from "@/utils/api";
import Image from "next/image";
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
  const { t } = await getT();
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
    <div className="relative z-1 w-full bg-white dark:bg-gray-900">
      <div className="absolute right-4 top-4 z-10">
        <LocaleSwitcher />
      </div>
      <div className="relative flex h-screen w-full flex-col justify-center lg:flex-row lg:justify-normal">
        <div className="flex w-full flex-col justify-center px-6 py-10 lg:w-1/2 lg:py-0">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-8">
              <h1 className="mb-2 text-title-sm font-semibold text-gray-800 dark:text-white/90">
                {t("Verify it's you")}
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {t("One more step to finish signing in to the admin panel.")}
              </p>
            </div>
            <VerifyForm
              method={challenge.method}
              maskedEmail={challenge.maskedEmail}
              destination={destination}
            />
          </div>
        </div>
        <div className="hidden w-full items-center bg-brand-950 dark:bg-white/5 lg:grid lg:w-1/2">
          <div className="relative z-1 flex items-center justify-center">
            <GridShape />
            <div className="flex max-w-xs flex-col items-center">
              <Image
                src={logoUrl || "/images/logo.png"}
                alt={t("IFA")}
                width={965}
                height={400}
                className="mb-4 h-10 w-auto"
                priority
              />
              <p className="text-center text-gray-400 dark:text-white/60">
                {t("Content management for the WebProfileIFA site.")}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
