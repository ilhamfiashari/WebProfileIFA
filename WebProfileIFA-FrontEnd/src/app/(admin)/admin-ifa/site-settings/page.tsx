import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import {
  DEFAULT_ADMIN_PAGE_THEMES,
  getAccessibilityEnabled,
  getBlogNewsletterSettingsAdmin,
  getCodeTheme,
  getCommentsEnabled,
  getCookieConsentSettingsAdmin,
  getGeneralSettings,
  getMaintenanceSettings,
  getMenuVisibility,
  getPageThemes,
  getSocialLinksAdmin,
} from "@/lib/adminApi";
import { getAdminToken, requireAdminUser } from "@/lib/adminAuth";
import { getCourses, getFeaturedCourseIds, getMenuOrder } from "@/utils/api";
import { AccessibilitySettingsCard } from "./AccessibilitySettingsCard";
import { BlogNewsletterSettingsCard } from "./BlogNewsletterSettingsCard";
import { CodeThemeCard } from "./CodeThemeCard";
import { CommentsSettingsCard } from "./CommentsSettingsCard";
import { CookieConsentSettingsCard } from "./CookieConsentSettingsCard";
import { FeaturedCoursesCard } from "./FeaturedCoursesCard";
import { GeneralSettingsCard } from "./GeneralSettingsCard";
import { MaintenanceModeCard } from "./MaintenanceModeCard";
import { MenuOrderCard } from "./MenuOrderCard";
import { MenuVisibilityCard } from "./MenuVisibilityCard";
import { PageThemesCard } from "./PageThemesCard";
import { SocialLinksCard } from "./SocialLinksCard";

const DEFAULT_MENU_ORDER = [
  "about",
  "education",
  "courses",
  "calendar",
  "supervision",
  "perwalian",
  "research",
  "virtual-lab",
  "skills",
  "projects",
  "blogs",
  "contact",
];

export default async function SiteSettingsPage() {
  const { t } = await getT();
  await requireAdminUser();
  const token = await getAdminToken();
  const visibility = token ? await getMenuVisibility(token) : {};
  const codeTheme = token ? await getCodeTheme(token) : "github-dark";
  const commentsEnabled = token ? await getCommentsEnabled(token) : true;
  const accessibilityEnabled = token ? await getAccessibilityEnabled(token) : true;
  const pageThemes = token ? await getPageThemes(token) : DEFAULT_ADMIN_PAGE_THEMES;
  const generalSettings = token
    ? await getGeneralSettings(token)
    : { siteTitle: "", tagline: "", logoUrl: null };
  const maintenanceSettings = token
    ? await getMaintenanceSettings(token)
    : { enabled: false, message: "", endAt: null, adminBypass: true };
  const [
    courses,
    featuredIds,
    menuOrder,
    blogNewsletterSettings,
    cookieConsentSettings,
    socialLinks,
  ] = await Promise.all([
    getCourses(),
    getFeaturedCourseIds(),
    getMenuOrder(),
    getBlogNewsletterSettingsAdmin(token ?? ""),
    getCookieConsentSettingsAdmin(token ?? ""),
    getSocialLinksAdmin(token ?? ""),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Site Settings")}</>} />

      <GeneralSettingsCard initial={generalSettings} />
      <SocialLinksCard initial={socialLinks} />

      <MenuVisibilityCard initial={visibility} />
      <MenuOrderCard initial={menuOrder.length ? menuOrder : DEFAULT_MENU_ORDER} />
      <FeaturedCoursesCard
        courses={courses.map((course) => ({ id: course.id, name: course.name }))}
        initial={featuredIds}
      />
      <PageThemesCard initial={pageThemes} />
      <CodeThemeCard initial={codeTheme} />
      <CommentsSettingsCard initial={commentsEnabled} />
      <BlogNewsletterSettingsCard initial={blogNewsletterSettings} />
      <CookieConsentSettingsCard initial={cookieConsentSettings} />
      <AccessibilitySettingsCard initial={accessibilityEnabled} />
      <MaintenanceModeCard initial={maintenanceSettings} />
    </div>
  );
}
