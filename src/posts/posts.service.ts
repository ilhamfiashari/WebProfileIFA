import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto, PostReferenceDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';

// undefined (field omitted) leaves the column untouched on update; null
// (explicitly sent) clears a previously-set schedule.
function resolveScheduledAt(
  value: string | null | undefined,
): Date | null | undefined {
  if (value === undefined) return undefined;
  return value === null ? null : new Date(value);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

const TAXONOMY_INCLUDE = { categories: true, tags: true } as const;

/** What the editor needs to show about a chosen related article. */
const RELATED_ADMIN_SELECT = {
  id: true,
  slug: true,
  title: true,
  image: true,
  published: true,
} as const;

/** What a reader sees of a suggested article. */
const RELATED_PUBLIC_SELECT = {
  slug: true,
  title: true,
  summary: true,
  image: true,
  publishedAt: true,
} as const;

/** An editing session's autosaves share one history entry for this long. */
const REVISION_FOLD_MS = 10 * 60 * 1000;
/** Oldest versions beyond this many are dropped. */
const REVISION_CAP = 50;
const PUBLIC_RELATED_FALLBACK = 3;

type Snapshot = {
  title: string;
  summary: string;
  content: string;
  image: string | null;
};

const sameSnapshot = (a: Snapshot, b: Snapshot) =>
  a.title === b.title &&
  a.summary === b.summary &&
  a.content === b.content &&
  (a.image ?? null) === (b.image ?? null);

function parseReferences(json: string | null): PostReferenceDto[] {
  if (!json) return [];
  try {
    const parsed: unknown = JSON.parse(json);
    return Array.isArray(parsed) ? (parsed as PostReferenceDto[]) : [];
  } catch {
    return [];
  }
}

/** The stored JSON column becomes a normal `references` array for callers. */
function withReferences<T extends { referencesJson: string | null }>(post: T) {
  const { referencesJson, ...rest } = post;
  return { ...rest, references: parseReferences(referencesJson) };
}

@Injectable()
export class PostsService {
  private readonly logger = new Logger(PostsService.name);

  constructor(private prisma: PrismaService) {}

  async findPublished() {
    const posts = await this.prisma.post.findMany({
      where: { published: true },
      orderBy: { publishedAt: 'desc' },
      include: TAXONOMY_INCLUDE,
    });
    const views = await this.viewCounts(posts.map((post) => post.slug));
    return posts.map((post) => ({
      ...post,
      viewCount: views.get(post.slug) ?? 0,
    }));
  }

  /**
   * Page views per post, from the visitor log (which already drops bots,
   * private IPs and rapid repeats). Counts start from when tracking began.
   */
  private async viewCounts(slugs: string[]): Promise<Map<string, number>> {
    if (slugs.length === 0) return new Map();
    const rows = await this.prisma.visitorVisit.groupBy({
      by: ['path'],
      where: { path: { in: slugs.map((slug) => `/blogs/${slug}`) } },
      _count: { _all: true },
    });
    return new Map(
      rows.map((row) => [row.path.replace(/^\/blogs\//, ''), row._count._all]),
    );
  }

  findAll() {
    return this.prisma.post.findMany({
      orderBy: { createdAt: 'desc' },
      include: TAXONOMY_INCLUDE,
    });
  }

  async findPublishedBySlug(slug: string, viewerEmail?: string) {
    const post = await this.prisma.post.findUnique({
      where: { slug },
      include: {
        ...TAXONOMY_INCLUDE,
        _count: { select: { likes: true } },
        related: {
          where: { published: true },
          select: RELATED_PUBLIC_SELECT,
        },
      },
    });
    if (!post || !post.published) {
      throw new NotFoundException(`Post "${slug}" not found`);
    }

    const { _count, related: chosenRelated, ...rest } = post;
    // The writer's own picks win; with none, suggest posts that share a tag.
    const related =
      chosenRelated.length > 0
        ? chosenRelated
        : await this.relatedByTags(
            post.id,
            post.tags.map((tag) => tag.id),
          );
    const likedByMe = viewerEmail
      ? Boolean(
          await this.prisma.postLike.findUnique({
            where: {
              postId_userEmail: { postId: post.id, userEmail: viewerEmail },
            },
          }),
        )
      : false;

    const views = await this.viewCounts([slug]);
    return {
      ...withReferences(rest),
      related,
      likeCount: _count.likes,
      likedByMe,
      viewCount: views.get(slug) ?? 0,
    };
  }

  private async relatedByTags(postId: string, tagIds: string[]) {
    if (tagIds.length === 0) return [];
    return this.prisma.post.findMany({
      where: {
        id: { not: postId },
        published: true,
        tags: { some: { id: { in: tagIds } } },
      },
      orderBy: { publishedAt: 'desc' },
      take: PUBLIC_RELATED_FALLBACK,
      select: RELATED_PUBLIC_SELECT,
    });
  }

  /** Toggles a like for `userEmail` on `slug` — a repeat call un-likes. */
  async toggleLike(
    slug: string,
    userEmail: string,
  ): Promise<{ liked: boolean; likeCount: number }> {
    const post = await this.findBySlugAny(slug);
    const existing = await this.prisma.postLike.findUnique({
      where: { postId_userEmail: { postId: post.id, userEmail } },
    });

    if (existing) {
      await this.prisma.postLike.delete({ where: { id: existing.id } });
    } else {
      await this.prisma.postLike.create({
        data: { postId: post.id, userEmail },
      });
    }

    const likeCount = await this.prisma.postLike.count({
      where: { postId: post.id },
    });
    return { liked: !existing, likeCount };
  }

  async findBySlugAny(slug: string) {
    const post = await this.prisma.post.findUnique({
      where: { slug },
      include: {
        ...TAXONOMY_INCLUDE,
        related: { select: RELATED_ADMIN_SELECT },
        _count: { select: { revisions: true } },
      },
    });
    if (!post) throw new NotFoundException(`Post "${slug}" not found`);
    const { _count, ...rest } = post;
    return { ...withReferences(rest), revisionCount: _count.revisions };
  }

  /** Existing posts among `slugs`, never the post itself, in the order given. */
  private async resolveRelated(slugs: string[] | undefined, selfSlug?: string) {
    if (!slugs) return undefined;
    const wanted = [...new Set(slugs)].filter((slug) => slug !== selfSlug);
    const found = await this.prisma.post.findMany({
      where: { slug: { in: wanted } },
      select: { id: true, slug: true },
    });
    const bySlug = new Map(found.map((post) => [post.slug, post.id]));
    return wanted.flatMap((slug) => {
      const id = bySlug.get(slug);
      return id ? [{ id }] : [];
    });
  }

  async create(dto: CreatePostDto) {
    const {
      tagNames,
      categoryIds,
      references,
      relatedSlugs,
      versionLabel,
      ...rest
    } = dto;
    const related = await this.resolveRelated(relatedSlugs, dto.slug);
    const created = await this.prisma.post.create({
      data: {
        ...rest,
        referencesJson: references ? JSON.stringify(references) : undefined,
        related: related ? { connect: related } : undefined,
        scheduledAt: resolveScheduledAt(dto.scheduledAt),
        publishedAt: dto.published ? new Date() : null,
        categories: categoryIds
          ? { connect: categoryIds.map((id) => ({ id })) }
          : undefined,
        tags: tagNames
          ? {
              connectOrCreate: tagNames.map((name) => ({
                where: { slug: slugify(name) },
                create: { name, slug: slugify(name) },
              })),
            }
          : undefined,
      },
      include: TAXONOMY_INCLUDE,
    });
    await this.prisma.postRevision.create({
      data: {
        postId: created.id,
        title: created.title,
        summary: created.summary,
        content: created.content,
        image: created.image,
        source: 'manual',
        label: versionLabel || 'Dibuat',
      },
    });
    return created;
  }

  async update(slug: string, dto: UpdatePostDto) {
    const before = await this.prisma.post.findUnique({ where: { slug } });
    if (!before) throw new NotFoundException(`Post "${slug}" not found`);
    const {
      tagNames,
      categoryIds,
      references,
      relatedSlugs,
      versionLabel,
      ...rest
    } = dto;
    const related = await this.resolveRelated(relatedSlugs, slug);
    const updated = await this.prisma.post.update({
      where: { slug },
      data: {
        ...rest,
        referencesJson:
          references === undefined ? undefined : JSON.stringify(references),
        related: related ? { set: related } : undefined,
        scheduledAt: resolveScheduledAt(dto.scheduledAt),
        publishedAt:
          dto.published === true
            ? new Date()
            : dto.published === false
              ? null
              : undefined,
        categories: categoryIds
          ? { set: categoryIds.map((id) => ({ id })) }
          : undefined,
        tags: tagNames
          ? {
              set: [],
              connectOrCreate: tagNames.map((name) => ({
                where: { slug: slugify(name) },
                create: { name, slug: slugify(name) },
              })),
            }
          : undefined,
      },
      include: TAXONOMY_INCLUDE,
    });
    await this.recordRevision(before, updated, versionLabel);
    return updated;
  }

  // --- Version history ---

  /**
   * Keeps the history of a post's writing. Only a change to the title,
   * summary, body or image is a new version. Autosaves from one editing
   * session fold into a single entry; an explicit save (with a label) is kept
   * as its own entry. The first change also keeps what the post looked like
   * before it, so the original can be brought back.
   */
  private async recordRevision(
    before: Snapshot & { id: string },
    after: Snapshot,
    label?: string,
  ) {
    if (sameSnapshot(before, after)) return;
    const postId = before.id;
    const count = await this.prisma.postRevision.count({ where: { postId } });
    if (count === 0) {
      await this.prisma.postRevision.create({
        data: {
          postId,
          title: before.title,
          summary: before.summary,
          content: before.content,
          image: before.image,
          source: 'initial',
          label: 'Versi awal',
        },
      });
    }
    const latest = await this.prisma.postRevision.findFirst({
      where: { postId },
      orderBy: { createdAt: 'desc' },
    });
    const data = {
      title: after.title,
      summary: after.summary,
      content: after.content,
      image: after.image,
    };
    const now = new Date();
    if (label) {
      await this.prisma.postRevision.create({
        data: { postId, ...data, source: 'manual', label },
      });
    } else if (
      latest &&
      latest.source === 'autosave' &&
      now.getTime() - latest.createdAt.getTime() < REVISION_FOLD_MS
    ) {
      await this.prisma.postRevision.update({
        where: { id: latest.id },
        data: { ...data, createdAt: now },
      });
    } else {
      await this.prisma.postRevision.create({
        data: { postId, ...data, source: 'autosave' },
      });
    }
    const surplus = await this.prisma.postRevision.findMany({
      where: { postId },
      orderBy: { createdAt: 'desc' },
      skip: REVISION_CAP,
      select: { id: true },
    });
    if (surplus.length > 0) {
      await this.prisma.postRevision.deleteMany({
        where: { id: { in: surplus.map((row) => row.id) } },
      });
    }
  }

  async listRevisions(slug: string) {
    const post = await this.findBySlugAny(slug);
    const rows = await this.prisma.postRevision.findMany({
      where: { postId: post.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        source: true,
        label: true,
        createdAt: true,
        content: true,
      },
    });
    return rows.map(({ content, ...row }) => ({
      ...row,
      size: content.length,
    }));
  }

  async getRevision(slug: string, revisionId: string) {
    const post = await this.findBySlugAny(slug);
    const revision = await this.prisma.postRevision.findFirst({
      where: { id: revisionId, postId: post.id },
    });
    if (!revision) {
      throw new NotFoundException(`Revision "${revisionId}" not found`);
    }
    return revision;
  }

  /** Brings an earlier version's text back, keeping the current one in the history. */
  async restoreRevision(slug: string, revisionId: string) {
    const revision = await this.getRevision(slug, revisionId);
    const current = await this.prisma.post.findUnique({ where: { slug } });
    if (!current) throw new NotFoundException(`Post "${slug}" not found`);
    const target: Snapshot = {
      title: revision.title,
      summary: revision.summary,
      content: revision.content,
      image: revision.image,
    };
    if (sameSnapshot(current, target)) return this.findBySlugAny(slug);
    // Keep the version being replaced, then write the old one back.
    await this.prisma.postRevision.create({
      data: {
        postId: current.id,
        title: current.title,
        summary: current.summary,
        content: current.content,
        image: current.image,
        source: 'manual',
        label: 'Sebelum dipulihkan',
      },
    });
    await this.prisma.post.update({ where: { slug }, data: target });
    await this.prisma.postRevision.create({
      data: {
        postId: current.id,
        ...target,
        source: 'restore',
        label: `Dipulihkan dari ${revision.createdAt.toISOString()}`,
      },
    });
    return this.findBySlugAny(slug);
  }

  /** Backs the "Post Tanpa Tag" stat on the taxonomy admin page. */
  countPostsWithoutTags() {
    return this.prisma.post.count({ where: { tags: { none: {} } } });
  }

  countAll() {
    return this.prisma.post.count();
  }

  async remove(slug: string) {
    await this.findBySlugAny(slug);
    return this.prisma.post.delete({ where: { slug } });
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async publishDueScheduledPosts() {
    try {
      const published = await this.runScheduledPublishSweep();
      if (published > 0) {
        this.logger.log(`Auto-published ${published} scheduled post(s).`);
      }
    } catch (error) {
      this.logger.error(
        'Failed to run scheduled-post publish sweep',
        error as Error,
      );
    }
  }

  /** Flips any post whose scheduledAt has passed to published, matching the
   * "Scheduled" status the admin picked in the editor. */
  async runScheduledPublishSweep(): Promise<number> {
    const due = await this.prisma.post.findMany({
      where: { published: false, scheduledAt: { lte: new Date() } },
      select: { slug: true },
    });
    if (due.length === 0) return 0;

    await this.prisma.post.updateMany({
      where: { slug: { in: due.map((post) => post.slug) } },
      data: { published: true, publishedAt: new Date() },
    });
    return due.length;
  }
}
