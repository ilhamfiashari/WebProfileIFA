import { getT } from "@/i18n/server";
import {
  getAccessibilityEnabled,
  getCodeTheme,
  getCommentsEnabled,
  getGeneralSettings,
  getMaintenanceSettings,
  getMenuVisibility,
} from "@/lib/adminApi";
import { getAdminToken, requireAdminUser } from "@/lib/adminAuth";
import { getCourses, getFeaturedCourseIds } from "@/utils/api";
import { AccessibilitySettingsCard } from "./AccessibilitySettingsCard";
import { CodeThemeCard } from "./CodeThemeCard";
import { CommentsSettingsCard } from "./CommentsSettingsCard";
import { FeaturedCoursesCard } from "./FeaturedCoursesCard";
import { GeneralSettingsCard } from "./GeneralSettingsCard";
import { MaintenanceModeCard } from "./MaintenanceModeCard";
import { MenuVisibilityCard } from "./MenuVisibilityCard";

export default async function SiteSettingsPage() {
  const { t } = await getT();
  await requireAdminUser();
  const token = await getAdminToken();
  const visibility = token ? await getMenuVisibility(token) : {};
  const codeTheme = token ? await getCodeTheme(token) : "github-dark";
  const commentsEnabled = token ? await getCommentsEnabled(token) : true;
  const accessibilityEnabled = token ? await getAccessibilityEnabled(token) : true;
  const generalSettings = token
    ? await getGeneralSettings(token)
    : { siteTitle: "", tagline: "", logoUrl: null };
  const maintenanceSettings = token
    ? await getMaintenanceSettings(token)
    : { enabled: false, message: "", endAt: null, adminBypass: true };
  const [courses, featuredIds] = await Promise.all([getCourses(), getFeaturedCourseIds()]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        {t("Site Settings")}
      </h1>

      <GeneralSettingsCard initial={generalSettings} />

      <MenuVisibilityCard initial={visibility} />
      <FeaturedCoursesCard
        courses={courses.map((course) => ({ id: course.id, name: course.name }))}
        initial={featuredIds}
      />
      <CodeThemeCard initial={codeTheme} />
      <CommentsSettingsCard initial={commentsEnabled} />
      <AccessibilitySettingsCard initial={accessibilityEnabled} />
      <MaintenanceModeCard initial={maintenanceSettings} />
    </div>
  );
}
