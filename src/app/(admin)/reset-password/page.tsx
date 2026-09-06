import GridShape from "@/components/common/GridShape";
import { getAdminUser } from "@/lib/adminAuth";
import { getResetTokenCookie } from "@/lib/resetTokenCookie";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const metadata = {
  title: "Reset password",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  const adminUser = await getAdminUser();
  if (adminUser) redirect("/admin-ifa");

  const token = await getResetTokenCookie();

  return (
    <div className="relative z-1 w-full bg-white dark:bg-gray-900">
      <div className="relative flex h-screen w-full flex-col justify-center lg:flex-row lg:justify-normal">
        <div className="flex w-full flex-col justify-center px-6 py-10 lg:w-1/2 lg:py-0">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-8 flex flex-col items-center gap-2 lg:hidden">
              <Image
                src="/images/logo.png"
                alt="IFA"
                width={965}
                height={400}
                className="h-12 w-auto"
                priority
              />
            </div>
            {token ? (
              <ResetPasswordForm />
            ) : (
              <div>
                <h1 className="mb-2 text-title-sm font-semibold text-gray-800 dark:text-white/90">
                  Reset link invalid
                </h1>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  This reset link is invalid or has expired.{" "}
                  <Link
                    href="/forgot-password"
                    className="font-medium text-brand-500 hover:text-brand-600"
                  >
                    Request a new one
                  </Link>
                  .
                </p>
              </div>
            )}
          </div>
        </div>
        <div className="hidden w-full items-center bg-brand-950 dark:bg-white/5 lg:grid lg:w-1/2">
          <div className="relative z-1 flex items-center justify-center">
            <GridShape />
            <div className="flex max-w-xs flex-col items-center">
              <Image
                src="/images/logo.png"
                alt="IFA"
                width={965}
                height={400}
                className="mb-4 h-10 w-auto"
                priority
              />
              <p className="text-center text-gray-400 dark:text-white/60">
                Content management for the WebProfileIFA site.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
