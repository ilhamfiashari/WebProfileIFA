import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CodeTheme, DEFAULT_CODE_THEME } from './code-themes';
import { MENU_KEYS, MenuKey } from './menu-keys';

const CODE_THEME_KEY = 'codeTheme';
const SEO_DEFAULTS_KEY = 'seoDefaults';
const LAST_ANALYZED_KEY = 'seoLastAnalyzedAt';
const FEATURED_COURSES_KEY = 'featuredCourses';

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
}
