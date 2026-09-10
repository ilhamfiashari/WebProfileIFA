import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SiteSettingsService } from '../site-settings/site-settings.service';
import { STATIC_PAGE_KEYS } from './static-page-keys';

const INTERNAL_LINK_RE = /\]\((\/(?:blogs|projects)\/[a-z0-9-]+)\)/g;
const IMAGE_NO_ALT_RE = /!\[\s*\]\([^)]+\)/g;

type ScoredEntry = {
  type: 'post' | 'project';
  slug: string;
  title: string;
  summary: string;
  seoTitle: string | null;
  metaDescription: string | null;
  tagOrCategoryCount: number;
  hasImage: boolean;
  score: number;
  status: 'Good' | 'Perlu Revisi' | 'Missing';
  brokenLinks: string[];
  imagesMissingAlt: number;
};

function scoreEntry(input: {
  title: string;
  seoTitle: string | null;
  metaDescription: string | null;
  tagOrCategoryCount: number;
  hasImage: boolean;
}): { score: number; status: ScoredEntry['status'] } {
  let score = 0;
  const descLen = (input.metaDescription || '').length;
  if (descLen >= 50 && descLen <= 160) score += 25;
  if (input.seoTitle || input.title.length <= 60) score += 25;
  if (input.tagOrCategoryCount > 0) score += 25;
  if (input.hasImage) score += 25;

  const status: ScoredEntry['status'] = !input.metaDescription
    ? 'Missing'
    : score >= 75
      ? 'Good'
      : 'Perlu Revisi';
  return { score, status };
}

@Injectable()
export class SeoService {
  constructor(
    private prisma: PrismaService,
    private siteSettings: SiteSettingsService,
  ) {}

  async analyze() {
    const [posts, projects] = await Promise.all([
      this.prisma.post.findMany({
        where: { published: true },
        include: { tags: true, categories: true },
      }),
      this.prisma.project.findMany({ where: { published: true } }),
    ]);

    const publishedPostSlugs = new Set(posts.map((p) => p.slug));
    const publishedProjectSlugs = new Set(projects.map((p) => p.slug));

    const checkBrokenLinks = (content: string): string[] => {
      const broken: string[] = [];
      for (const match of content.matchAll(INTERNAL_LINK_RE)) {
        const path = match[1];
        if (path.startsWith('/blogs/')) {
          const slug = path.slice('/blogs/'.length);
          if (!publishedPostSlugs.has(slug)) broken.push(path);
        } else if (path.startsWith('/projects/')) {
          const slug = path.slice('/projects/'.length);
          if (!publishedProjectSlugs.has(slug)) broken.push(path);
        }
      }
      return broken;
    };

    const countMissingAlt = (content: string): number =>
      (content.match(IMAGE_NO_ALT_RE) || []).length;

    const postEntries: ScoredEntry[] = posts.map((post) => {
      const { score, status } = scoreEntry({
        title: post.title,
        seoTitle: post.seoTitle,
        metaDescription: post.metaDescription,
        tagOrCategoryCount: post.tags.length + post.categories.length,
        hasImage: Boolean(post.image),
      });
      return {
        type: 'post',
        slug: post.slug,
        title: post.title,
        summary: post.summary,
        seoTitle: post.seoTitle,
        metaDescription: post.metaDescription,
        tagOrCategoryCount: post.tags.length + post.categories.length,
        hasImage: Boolean(post.image),
        score,
        status,
        brokenLinks: checkBrokenLinks(post.content),
        imagesMissingAlt: countMissingAlt(post.content),
      };
    });

    const projectEntries: ScoredEntry[] = projects.map((project) => {
      const { score, status } = scoreEntry({
        title: project.title,
        seoTitle: project.seoTitle,
        metaDescription: project.metaDescription,
        tagOrCategoryCount: project.category ? 1 : 0,
        hasImage: Boolean(project.image),
      });
      return {
        type: 'project',
        slug: project.slug,
        title: project.title,
        summary: project.summary,
        seoTitle: project.seoTitle,
        metaDescription: project.metaDescription,
        tagOrCategoryCount: project.category ? 1 : 0,
        hasImage: Boolean(project.image),
        score,
        status,
        brokenLinks: checkBrokenLinks(project.content),
        imagesMissingAlt: countMissingAlt(project.content),
      };
    });

    const allEntries = [...postEntries, ...projectEntries];
    const seoScore = allEntries.length
      ? Math.round(
          allEntries.reduce((sum, e) => sum + e.score, 0) / allEntries.length,
        )
      : 0;
    const metaMissingCount = allEntries.filter(
      (e) => e.status !== 'Good',
    ).length;
    const brokenLinkCount = allEntries.reduce(
      (sum, e) => sum + e.brokenLinks.length,
      0,
    );
    const imagesMissingAltCount = allEntries.reduce(
      (sum, e) => sum + e.imagesMissingAlt,
      0,
    );
    // Static pages + published posts/projects. Course-material sub-pages
    // (also in the real sitemap.xml) aren't counted here for simplicity —
    // this is a proxy for "indexed", not a literal mirror of sitemap.ts.
    const indexedPages =
      STATIC_PAGE_KEYS.length + posts.length + projects.length;

    const lastAnalyzedAt = await this.siteSettings.setLastAnalyzedAtNow();

    return {
      seoScore,
      indexedPages,
      metaMissingCount,
      brokenLinkCount,
      imagesMissingAltCount,
      lastAnalyzedAt,
      posts: postEntries,
      projects: projectEntries,
    };
  }
}
