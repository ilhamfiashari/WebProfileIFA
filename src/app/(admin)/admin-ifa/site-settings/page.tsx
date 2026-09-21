import Image from "next/image";

import { getT } from "@/i18n/server";
import { getCodeTheme, getMenuVisibility } from "@/lib/adminApi";
import { getAdminToken, requireAdminUser } from "@/lib/adminAuth";
import { getCourses, getFeaturedCourseIds } from "@/utils/api";
import { CodeThemeCard } from "./CodeThemeCard";
import { FeaturedCoursesCard } from "./FeaturedCoursesCard";
import { MenuVisibilityCard } from "./MenuVisibilityCard";

export default async function SiteSettingsPage() {
  const { t } = await getT();
  await requireAdminUser();
  const token = await getAdminToken();
  const visibility = token ? await getMenuVisibility(token) : {};
  const codeTheme = token ? await getCodeTheme(token) : "github-dark";
  const [courses, featuredIds] = await Promise.all([getCourses(), getFeaturedCourseIds()]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        {t("Site Settings")}
      </h1>

      <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">{t("Logo")}</p>
        <div className="flex items-center gap-6 rounded-lg border border-dashed border-gray-200 p-6 dark:border-gray-700">
          <Image
            src="/images/logo.png"
            alt={t("IFA")}
            width={965}
            height={400}
            className="h-12 w-auto"
          />
        </div>
      </div>

      <MenuVisibilityCard initial={visibility} />
      <FeaturedCoursesCard
        courses={courses.map((course) => ({ id: course.id, name: course.name }))}
        initial={featuredIds}
      />
      <CodeThemeCard initial={codeTheme} />
    </div>
  );
}
