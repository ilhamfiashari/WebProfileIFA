import { LocaleSwitcher } from "@/app/(public)/_components/common/locale-switcher";
import GridShape from "@/components/common/GridShape";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import { getAdminUser } from "@/lib/adminAuth";
import { getGeneralSiteSettings } from "@/utils/api";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Forgot password"), robots: { index: false, follow: false } };
}

export default async function ForgotPasswordPage() {
  const { t } = await getT();
  const adminUser = await getAdminUser();
  if (adminUser) redirect("/admin-ifa");
  const { logoUrl } = await getGeneralSiteSettings();

  return (
    <div className="relative z-1 w-full bg-white dark:bg-gray-900">
      <div className="absolute right-4 top-4 z-10">
        <LocaleSwitcher />
      </div>
      <div className="relative flex h-screen w-full flex-col justify-center lg:flex-row lg:justify-normal">
        <div className="flex w-full flex-col justify-center px-6 py-10 lg:w-1/2 lg:py-0">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-8 flex flex-col items-center gap-2 lg:hidden">
              <Image
                src={logoUrl || "/images/logo.png"}
                alt={t("IFA")}
                width={965}
                height={400}
                className="h-12 w-auto"
                priority
              />
            </div>
            <ForgotPasswordForm />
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
