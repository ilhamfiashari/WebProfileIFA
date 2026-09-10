import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CodeTheme, DEFAULT_CODE_THEME } from './code-themes';
import { MENU_KEYS, MenuKey } from './menu-keys';

const CODE_THEME_KEY = 'codeTheme';
const SEO_DEFAULTS_KEY = 'seoDefaults';
const LAST_ANALYZED_KEY = 'seoLastAnalyzedAt';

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
