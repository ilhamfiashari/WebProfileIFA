import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CodeTheme, DEFAULT_CODE_THEME } from './code-themes';
import {
  AboutContentDto,
  UpdateAboutPageDto,
} from './dto/update-about-page.dto';
import { MAIN_MENU_KEYS, MENU_KEYS, MenuKey } from './menu-keys';
import {
  PageThemes,
  THEMED_PAGES,
  defaultPageThemes,
  pageThemeProblem,
} from './page-themes';
import { UpdatePageThemesDto } from './dto/update-page-themes.dto';
import { UpdateBlogNewsletterDto } from './dto/update-blog-newsletter.dto';
import { UpdateCookieConsentDto } from './dto/update-cookie-consent.dto';
import {
  SOCIAL_PLATFORMS,
  SocialPlatform,
  UpdateSocialLinksDto,
} from './dto/update-social-links.dto';

const CODE_THEME_KEY = 'codeTheme';
const SEO_DEFAULTS_KEY = 'seoDefaults';
const LAST_ANALYZED_KEY = 'seoLastAnalyzedAt';
const FEATURED_COURSES_KEY = 'featuredCourses';
const GENERAL_SETTINGS_KEY = 'generalSettings';
const COMMENTS_ENABLED_KEY = 'commentsEnabled';
const ACCESSIBILITY_ENABLED_KEY = 'accessibilityEnabled';
const MAINTENANCE_MODE_KEY = 'maintenanceMode';
const ABOUT_PAGE_KEY = 'aboutPage';
const MENU_ORDER_KEY = 'menuOrder';
const PAGE_THEMES_KEY = 'pageThemes';
const BLOG_NEWSLETTER_KEY = 'blogNewsletterSettings';
const COOKIE_CONSENT_KEY = 'cookieConsentSettings';
const SOCIAL_LINKS_KEY = 'socialLinks';

export type SocialLinkSetting = {
  platform: SocialPlatform;
  label: string;
  username: string;
  url: string;
  enabled: boolean;
};

const DEFAULT_SOCIAL_LINKS: SocialLinkSetting[] = [
  {
    platform: 'github',
    label: 'GitHub',
    username: '@ilhamfiashari',
    url: 'https://github.com/ilhamfiashari',
    enabled: true,
  },
  {
    platform: 'linkedin',
    label: 'LinkedIn',
    username: 'Ilham Firman Ashari',
    url: 'https://www.linkedin.com/in/ilham-firman-ashari-7057761ab/',
    enabled: true,
  },
  {
    platform: 'instagram',
    label: 'Instagram',
    username: '@ilhamfirmanashari',
    url: 'https://www.instagram.com/ilhamfirmanashari',
    enabled: true,
  },
  {
    platform: 'threads',
    label: 'Threads',
    username: '@ilhamfirmanashari',
    url: 'https://www.threads.net/@ilhamfirmanashari',
    enabled: true,
  },
  {
    platform: 'email',
    label: 'Email',
    username: 'firman.ashari@if.itera.ac.id',
    url: 'mailto:firman.ashari@if.itera.ac.id',
    enabled: true,
  },
];

function isSafeSocialUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

export type BlogNewsletterSettings = {
  enabled: boolean;
  sendWelcomeEmail: boolean;
  autoNotifyOnPublish: boolean;
  showOnBlogList: boolean;
  showOnArticlePage: boolean;
};

const DEFAULT_BLOG_NEWSLETTER_SETTINGS: BlogNewsletterSettings = {
  enabled: true,
  sendWelcomeEmail: true,
  autoNotifyOnPublish: false,
  showOnBlogList: true,
  showOnArticlePage: true,
};

export type CookieConsentSettings = {
  enabled: boolean;
  privacyUrl: string;
  impressumUrl: string;
};

const DEFAULT_COOKIE_CONSENT_SETTINGS: CookieConsentSettings = {
  enabled: true,
  privacyUrl: '/privacy',
  impressumUrl: '/impressum',
};

function sanitizeLocalPath(
  value: string | undefined,
  fallback: string,
): string {
  const trimmed = value?.trim();
  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }
  return trimmed;
}

export type SeoDefaults = {
  siteTitleFormat: string;
  metaDescriptionDefault: string;
  ogTitleFormat: string;
  ogDescriptionDefault: string;
  schemaEnabled: boolean;
};

const DEFAULT_SEO_DEFAULTS: SeoDefaults = {
  siteTitleFormat: '%title% | Ilham F. Ashari',
  metaDescriptionDefault:
    'Blog pribadi yang membahas teknologi, jaringan komputer, keamanan sistem, dan penelitian akademik.',
  ogTitleFormat: '%title% | Ilham F. Ashari',
  ogDescriptionDefault:
    'Temukan artikel menarik tentang teknologi, penelitian, dan pengalaman akademik di blog ini.',
  schemaEnabled: true,
};

export type AboutPageOverrides = {
  id: Partial<AboutContentDto>;
  en: Partial<AboutContentDto>;
  // Only present once an admin has saved the switch; absent means "on".
  stegoEnabled?: boolean;
};

export type GeneralSettings = {
  siteTitle: string;
  tagline: string;
  // Path served by the uploads controller (e.g. "/uploads/image/<uuid>.png"),
  // never an arbitrary URL — this gets embedded as an <img>/<Image> src on
  // every page, so it's validated against that exact shape in the DTO.
  logoUrl: string | null;
};

const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  siteTitle: 'Ilham F. Ashari',
  tagline: '',
  logoUrl: null,
};

export type MaintenanceSettings = {
  enabled: boolean;
  message: string;
  // ISO datetime or null. Shown on the maintenance page as the expected-back
  // time. Once it passes, getMaintenanceSettings switches `enabled` off and
  // persists that, so the stored toggle always matches what is enforced.
  endAt: string | null;
  // When true, a request carrying the admin session cookie skips the
  // maintenance page entirely — same presence-only trust level the proxy
  // middleware already uses for the /admin-ifa redirect gate.
  adminBypass: boolean;
};

const DEFAULT_MAINTENANCE_SETTINGS: MaintenanceSettings = {
  enabled: false,
  message:
    'Situs sedang dalam pemeliharaan. Mohon maaf atas ketidaknyamanannya, silakan kembali lagi nanti.',
  endAt: null,
  adminBypass: true,
};

@Injectable()
export class SiteSettingsService {
  constructor(private prisma: PrismaService) {}

  async getCodeTheme(): Promise<CodeTheme> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: CODE_THEME_KEY },
    });
    return (row?.value as CodeTheme) || DEFAULT_CODE_THEME;
  }

  async setCodeTheme(theme: string): Promise<CodeTheme> {
    await this.prisma.siteSetting.upsert({
      where: { key: CODE_THEME_KEY },
      create: { key: CODE_THEME_KEY, value: theme },
      update: { value: theme },
    });
    return this.getCodeTheme();
  }

  /** Site-wide switch, checked alongside each post's own commentsEnabled —
   * whichever is stricter wins. Defaults to on so existing behavior doesn't
   * change until an admin explicitly turns it off. */
  async getCommentsEnabled(): Promise<boolean> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: COMMENTS_ENABLED_KEY },
    });
    return row ? row.value === 'true' : true;
  }

  /** Whether the public site shows its accessibility menu. On by default, so
   * visitors keep the aids until an admin explicitly switches them off. */
  async getAccessibilityEnabled(): Promise<boolean> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: ACCESSIBILITY_ENABLED_KEY },
    });
    return row ? row.value === 'true' : true;
  }

  async setAccessibilityEnabled(enabled: boolean): Promise<boolean> {
    await this.prisma.siteSetting.upsert({
      where: { key: ACCESSIBILITY_ENABLED_KEY },
      create: { key: ACCESSIBILITY_ENABLED_KEY, value: String(enabled) },
      update: { value: String(enabled) },
    });
    return enabled;
  }

  async setCommentsEnabled(enabled: boolean): Promise<boolean> {
    await this.prisma.siteSetting.upsert({
      where: { key: COMMENTS_ENABLED_KEY },
      create: { key: COMMENTS_ENABLED_KEY, value: String(enabled) },
      update: { value: String(enabled) },
    });
    return enabled;
  }

  /**
   * The courses shown on the home page, in order. An empty list means the admin
   * hasn't chosen, and the site falls back to its built-in picks. Ids of courses
   * that were unpublished or deleted since are dropped.
   */
  async getFeaturedCourses(): Promise<string[]> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: FEATURED_COURSES_KEY },
    });
    if (!row) return [];
    let ids: string[];
    try {
      const parsed: unknown = JSON.parse(row.value);
      ids = Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string')
        : [];
    } catch {
      return [];
    }
    if (ids.length === 0) return [];
    const live = await this.prisma.course.findMany({
      where: { id: { in: ids }, published: true },
      select: { id: true },
    });
    const liveIds = new Set(live.map((course) => course.id));
    return ids.filter((id) => liveIds.has(id));
  }

  async setFeaturedCourses(ids: string[]): Promise<string[]> {
    if (ids.length > 0) {
      const found = await this.prisma.course.count({
        where: { id: { in: ids }, published: true },
      });
      if (found !== ids.length) {
        throw new BadRequestException(
          'One or more courses do not exist or are not published.',
        );
      }
    }
    await this.prisma.siteSetting.upsert({
      where: { key: FEATURED_COURSES_KEY },
      create: { key: FEATURED_COURSES_KEY, value: JSON.stringify(ids) },
      update: { value: JSON.stringify(ids) },
    });
    return this.getFeaturedCourses();
  }

  /** Every known menu key, defaulting to visible unless a row says otherwise. */
  async getMenuVisibility(): Promise<Record<MenuKey, boolean>> {
    const rows = await this.prisma.siteMenuVisibility.findMany();
    const hidden = new Set(
      rows.filter((row) => !row.visible).map((row) => row.key),
    );
    return Object.fromEntries(
      MENU_KEYS.map((key) => [key, !hidden.has(key)]),
    ) as Record<MenuKey, boolean>;
  }

  async setMenuVisibility(key: string, visible: boolean) {
    await this.prisma.siteMenuVisibility.upsert({
      where: { key },
      create: { key, visible },
      update: { visible },
    });
    return this.getMenuVisibility();
  }

  // The main navigation's left-to-right order. Whatever was saved is kept,
  // minus unknown or repeated keys; keys it lacks follow in their default order.
  async getMenuOrder(): Promise<{ order: string[] }> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: MENU_ORDER_KEY },
    });
    let saved: unknown = [];
    if (row) {
      try {
        saved = JSON.parse(row.value);
      } catch {
        saved = [];
      }
    }
    const known = (MAIN_MENU_KEYS as readonly string[]).slice();
    const order: string[] = [];
    for (const key of Array.isArray(saved) ? saved : []) {
      if (
        typeof key === 'string' &&
        known.includes(key) &&
        !order.includes(key)
      ) {
        order.push(key);
      }
    }
    for (const key of known) if (!order.includes(key)) order.push(key);
    return { order };
  }

  async setMenuOrder(order: string[]) {
    const value = JSON.stringify(order);
    await this.prisma.siteSetting.upsert({
      where: { key: MENU_ORDER_KEY },
      create: { key: MENU_ORDER_KEY, value },
      update: { value },
    });
    return this.getMenuOrder();
  }

  /**
   * Which themes each public page offers and which one it opens on. Anything
   * missing, corrupt or invalid in the stored value falls back to the built-in
   * defaults for that page, so a bad row can never break the public site.
   */
  async getPageThemes(): Promise<PageThemes> {
    const result = defaultPageThemes();
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: PAGE_THEMES_KEY },
    });
    if (!row) return result;
    let stored: unknown;
    try {
      stored = JSON.parse(row.value);
    } catch {
      return result;
    }
    if (typeof stored !== 'object' || stored === null) return result;
    for (const page of THEMED_PAGES) {
      const choice = (stored as Record<string, unknown>)[page];
      if (typeof choice !== 'object' || choice === null) continue;
      const candidate = {
        enabled: (choice as { enabled?: unknown }).enabled,
        default: (choice as { default?: unknown }).default,
      } as PageThemes[typeof page];
      if (pageThemeProblem(page, candidate) === null) {
        result[page] = {
          enabled: [...candidate.enabled],
          default: candidate.default,
        };
      }
    }
    return result;
  }

  // Merges the page(s) sent over what is stored, validates every page, then
  // saves. A page left out keeps its current value.
  async setPageThemes(dto: UpdatePageThemesDto): Promise<PageThemes> {
    const merged = await this.getPageThemes();
    for (const page of THEMED_PAGES) {
      const incoming = dto[page];
      if (incoming) {
        merged[page] = {
          enabled: [...incoming.enabled],
          default: incoming.default,
        };
      }
    }
    for (const page of THEMED_PAGES) {
      const problem = pageThemeProblem(page, merged[page]);
      if (problem) throw new BadRequestException(problem);
    }
    const value = JSON.stringify(merged);
    await this.prisma.siteSetting.upsert({
      where: { key: PAGE_THEMES_KEY },
      create: { key: PAGE_THEMES_KEY, value },
      update: { value },
    });
    return merged;
  }

  async getSeoDefaults(): Promise<SeoDefaults> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: SEO_DEFAULTS_KEY },
    });
    if (!row) return DEFAULT_SEO_DEFAULTS;
    try {
      const stored = JSON.parse(row.value) as Partial<SeoDefaults>;
      return { ...DEFAULT_SEO_DEFAULTS, ...stored };
    } catch {
      return DEFAULT_SEO_DEFAULTS;
    }
  }

  async setSeoDefaults(defaults: SeoDefaults): Promise<SeoDefaults> {
    const value = JSON.stringify(defaults);
    await this.prisma.siteSetting.upsert({
      where: { key: SEO_DEFAULTS_KEY },
      create: { key: SEO_DEFAULTS_KEY, value },
      update: { value },
    });
    return this.getSeoDefaults();
  }

  async getGeneralSettings(): Promise<GeneralSettings> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: GENERAL_SETTINGS_KEY },
    });
    if (!row) return DEFAULT_GENERAL_SETTINGS;
    try {
      const stored = JSON.parse(row.value) as Partial<GeneralSettings>;
      return { ...DEFAULT_GENERAL_SETTINGS, ...stored };
    } catch {
      return DEFAULT_GENERAL_SETTINGS;
    }
  }

  async setGeneralSettings(
    settings: GeneralSettings,
  ): Promise<GeneralSettings> {
    const value = JSON.stringify(settings);
    await this.prisma.siteSetting.upsert({
      where: { key: GENERAL_SETTINGS_KEY },
      create: { key: GENERAL_SETTINGS_KEY, value },
      update: { value },
    });
    return this.getGeneralSettings();
  }

  // The About page's copy overrides, per language. Empty objects (the default)
  // mean "use the built-in text"; the website merges these over its defaults.
  // This is the PUBLIC view: draft steganography projects never leave the
  // server, and switching the section off removes its content entirely.
  async getAboutPage(): Promise<AboutPageOverrides> {
    const stored = await this.readAboutPage();
    const result: AboutPageOverrides = { id: stored.id, en: stored.en };
    if (stored.stegoEnabled !== undefined)
      result.stegoEnabled = stored.stegoEnabled;
    for (const locale of ['id', 'en'] as const) {
      const { stegoProjects, ...rest } = stored[locale];
      result[locale] = rest;
      if (Array.isArray(stegoProjects) && stored.stegoEnabled !== false) {
        result[locale].stegoProjects = stegoProjects.filter(
          (project) => project.published === true,
        );
      }
    }
    return result;
  }

  // The admin view: everything that was saved, drafts included.
  getAboutPageForAdmin(): Promise<AboutPageOverrides> {
    return this.readAboutPage();
  }

  async setAboutPage(dto: UpdateAboutPageDto): Promise<AboutPageOverrides> {
    const value = JSON.stringify({
      id: dto.id ?? {},
      en: dto.en ?? {},
      stegoEnabled: dto.stegoEnabled,
    });
    await this.prisma.siteSetting.upsert({
      where: { key: ABOUT_PAGE_KEY },
      create: { key: ABOUT_PAGE_KEY, value },
      update: { value },
    });
    return this.readAboutPage();
  }

  private async readAboutPage(): Promise<AboutPageOverrides> {
    const empty: AboutPageOverrides = { id: {}, en: {} };
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: ABOUT_PAGE_KEY },
    });
    if (!row) return empty;
    try {
      const stored = JSON.parse(row.value) as Partial<AboutPageOverrides>;
      const result: AboutPageOverrides = {
        id: stored.id ?? {},
        en: stored.en ?? {},
      };
      if (typeof stored.stegoEnabled === 'boolean') {
        result.stegoEnabled = stored.stegoEnabled;
      }
      return result;
    } catch {
      return empty;
    }
  }

  async getMaintenanceSettings(): Promise<MaintenanceSettings> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: MAINTENANCE_MODE_KEY },
    });
    if (!row) return DEFAULT_MAINTENANCE_SETTINGS;
    let settings: MaintenanceSettings;
    try {
      const stored = JSON.parse(row.value) as Partial<MaintenanceSettings>;
      settings = { ...DEFAULT_MAINTENANCE_SETTINGS, ...stored };
    } catch {
      return DEFAULT_MAINTENANCE_SETTINGS;
    }
    if (settings.enabled && this.hasPassed(settings.endAt)) {
      const expired = { ...settings, enabled: false };
      // Only write if nobody changed the row since we read it, so an admin
      // re-enabling maintenance at the same moment is never overwritten.
      await this.prisma.siteSetting.updateMany({
        where: { key: MAINTENANCE_MODE_KEY, value: row.value },
        data: { value: JSON.stringify(expired) },
      });
      return expired;
    }
    return settings;
  }

  async setMaintenanceSettings(
    settings: MaintenanceSettings,
  ): Promise<MaintenanceSettings> {
    if (settings.enabled && this.hasPassed(settings.endAt)) {
      throw new BadRequestException(
        'Jadwal berakhir sudah lewat. Ubah ke waktu yang akan datang atau kosongkan untuk mengaktifkan maintenance.',
      );
    }
    const value = JSON.stringify(settings);
    await this.prisma.siteSetting.upsert({
      where: { key: MAINTENANCE_MODE_KEY },
      create: { key: MAINTENANCE_MODE_KEY, value },
      update: { value },
    });
    return this.getMaintenanceSettings();
  }

  private hasPassed(iso: string | null): boolean {
    if (!iso) return false;
    const time = Date.parse(iso);
    return !Number.isNaN(time) && time <= Date.now();
  }

  getStaticPageOverrides() {
    return this.prisma.staticPageSeo.findMany();
  }

  async setStaticPageOverride(
    pageKey: string,
    title?: string,
    description?: string,
  ) {
    return this.prisma.staticPageSeo.upsert({
      where: { pageKey },
      create: { pageKey, title, description },
      update: { title, description },
    });
  }

  async getLastAnalyzedAt(): Promise<string | null> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: LAST_ANALYZED_KEY },
    });
    return row?.value ?? null;
  }

  async setLastAnalyzedAtNow(): Promise<string> {
    const value = new Date().toISOString();
    await this.prisma.siteSetting.upsert({
      where: { key: LAST_ANALYZED_KEY },
      create: { key: LAST_ANALYZED_KEY, value },
      update: { value },
    });
    return value;
  }

  async getBlogNewsletterSettings(): Promise<BlogNewsletterSettings> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: BLOG_NEWSLETTER_KEY },
    });
    if (!row) return DEFAULT_BLOG_NEWSLETTER_SETTINGS;
    try {
      const stored = JSON.parse(row.value) as Partial<BlogNewsletterSettings>;
      return { ...DEFAULT_BLOG_NEWSLETTER_SETTINGS, ...stored };
    } catch {
      return DEFAULT_BLOG_NEWSLETTER_SETTINGS;
    }
  }

  async setBlogNewsletterSettings(
    dto: UpdateBlogNewsletterDto,
  ): Promise<BlogNewsletterSettings> {
    const current = await this.getBlogNewsletterSettings();
    const next: BlogNewsletterSettings = {
      enabled: dto.enabled ?? current.enabled,
      sendWelcomeEmail: dto.sendWelcomeEmail ?? current.sendWelcomeEmail,
      autoNotifyOnPublish:
        dto.autoNotifyOnPublish ?? current.autoNotifyOnPublish,
      showOnBlogList: dto.showOnBlogList ?? current.showOnBlogList,
      showOnArticlePage: dto.showOnArticlePage ?? current.showOnArticlePage,
    };
    await this.prisma.siteSetting.upsert({
      where: { key: BLOG_NEWSLETTER_KEY },
      create: { key: BLOG_NEWSLETTER_KEY, value: JSON.stringify(next) },
      update: { value: JSON.stringify(next) },
    });
    return next;
  }

  async getCookieConsentSettings(): Promise<CookieConsentSettings> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: COOKIE_CONSENT_KEY },
    });
    if (!row) return DEFAULT_COOKIE_CONSENT_SETTINGS;
    try {
      const stored = JSON.parse(row.value) as Partial<CookieConsentSettings>;
      return {
        enabled:
          typeof stored.enabled === 'boolean'
            ? stored.enabled
            : DEFAULT_COOKIE_CONSENT_SETTINGS.enabled,
        privacyUrl: sanitizeLocalPath(
          stored.privacyUrl,
          DEFAULT_COOKIE_CONSENT_SETTINGS.privacyUrl,
        ),
        impressumUrl: sanitizeLocalPath(
          stored.impressumUrl,
          DEFAULT_COOKIE_CONSENT_SETTINGS.impressumUrl,
        ),
      };
    } catch {
      return DEFAULT_COOKIE_CONSENT_SETTINGS;
    }
  }

  async setCookieConsentSettings(
    dto: UpdateCookieConsentDto,
  ): Promise<CookieConsentSettings> {
    const current = await this.getCookieConsentSettings();
    const next: CookieConsentSettings = {
      enabled: dto.enabled ?? current.enabled,
      privacyUrl: sanitizeLocalPath(dto.privacyUrl, current.privacyUrl),
      impressumUrl: sanitizeLocalPath(dto.impressumUrl, current.impressumUrl),
    };
    await this.prisma.siteSetting.upsert({
      where: { key: COOKIE_CONSENT_KEY },
      create: { key: COOKIE_CONSENT_KEY, value: JSON.stringify(next) },
      update: { value: JSON.stringify(next) },
    });
    return next;
  }

  async getSocialLinks(): Promise<SocialLinkSetting[]> {
    const row = await this.prisma.siteSetting.findUnique({
      where: { key: SOCIAL_LINKS_KEY },
    });
    if (!row) return DEFAULT_SOCIAL_LINKS;
    try {
      const parsed = JSON.parse(row.value) as unknown;
      if (!Array.isArray(parsed)) return DEFAULT_SOCIAL_LINKS;
      const valid = parsed
        .filter((item): item is SocialLinkSetting => {
          if (!item || typeof item !== 'object') return false;
          const rec = item as Record<string, unknown>;
          return (
            typeof rec.platform === 'string' &&
            (SOCIAL_PLATFORMS as readonly string[]).includes(rec.platform) &&
            typeof rec.label === 'string' &&
            typeof rec.username === 'string' &&
            typeof rec.url === 'string' &&
            typeof rec.enabled === 'boolean' &&
            isSafeSocialUrl(rec.url)
          );
        })
        .slice(0, 20);
      return valid;
    } catch {
      return DEFAULT_SOCIAL_LINKS;
    }
  }

  async setSocialLinks(
    dto: UpdateSocialLinksDto,
  ): Promise<SocialLinkSetting[]> {
    const cleaned: SocialLinkSetting[] = [];
    for (const item of dto.links) {
      const url = item.url.trim();
      const label = item.label.trim();
      const username = item.username.trim();
      if (!url) continue;
      if (!isSafeSocialUrl(url)) {
        throw new BadRequestException(
          `URL tidak valid untuk ${label || item.platform}. Gunakan awalan https://, http://, atau mailto:.`,
        );
      }
      cleaned.push({
        platform: item.platform,
        label: label || item.platform,
        username: username || label || item.platform,
        url,
        enabled: item.enabled,
      });
    }
    await this.prisma.siteSetting.upsert({
      where: { key: SOCIAL_LINKS_KEY },
      create: { key: SOCIAL_LINKS_KEY, value: JSON.stringify(cleaned) },
      update: { value: JSON.stringify(cleaned) },
    });
    return cleaned;
  }
}
