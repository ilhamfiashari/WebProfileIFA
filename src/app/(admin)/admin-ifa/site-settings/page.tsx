import Image from "next/image";

import { getAdminToken, requireAdminUser } from "@/lib/adminAuth";
import { getCodeTheme, getMenuVisibility } from "@/lib/adminApi";
import { CodeThemeCard } from "./CodeThemeCard";
import { MenuVisibilityCard } from "./MenuVisibilityCard";

export default async function SiteSettingsPage() {
  await requireAdminUser();
  const token = await getAdminToken();
  const visibility = token ? await getMenuVisibility(token) : {};
  const codeTheme = token ? await getCodeTheme(token) : "github-dark";

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Site Settings</h1>

      <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">Logo</p>
        <div className="flex items-center gap-6 rounded-lg border border-dashed border-gray-200 p-6 dark:border-gray-700">
          <Image
            src="/images/logo.png"
            alt="IFA"
            width={965}
            height={400}
            className="h-12 w-auto"
          />
        </div>
      </div>

      <MenuVisibilityCard initial={visibility} />
      <CodeThemeCard initial={codeTheme} />
    </div>
  );
}
