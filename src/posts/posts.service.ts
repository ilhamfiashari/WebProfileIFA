import { createHash, randomBytes } from 'crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { SiteSettingsService } from '../site-settings/site-settings.service';
import { BlogNewsletterMailer } from './blog-newsletter-mailer';
import { BroadcastSubscribersDto } from './dto/broadcast-subscribers.dto';
import { BulkSubscribersDto } from './dto/bulk-subscribers.dto';
import { CreatePostDto, PostReferenceDto } from './dto/create-post.dto';
import { CreateSubscriberDto } from './dto/create-subscriber.dto';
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

/** What a reader sees of a suggested article (content is read only to compute readingTime). */
const RELATED_PUBLIC_SELECT = {
  slug: true,
  title: true,
  summary: true,
  image: true,
  publishedAt: true,
  content: true,
} as const;

type RelatedPublicRow = {
  slug: string;
  title: string;
  summary: string;
  image: string | null;
  publishedAt: Date | null;
  content: string;
};

function estimateReadingTime(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

function toRelatedPublic(row: RelatedPublicRow) {
  const { content, ...rest } = row;
  return { ...rest, readingTime: estimateReadingTime(content) };
}

const UNSUBSCRIBE_TOKEN_RE = /^[A-Za-z0-9_-]{32,128}$/;

function hashUnsubscribeToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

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

  constructor(
    private prisma: PrismaService,
    private newsletterMailer?: BlogNewsletterMailer,
    private siteSettings?: SiteSettingsService,
  ) {}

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
        _count: { select: { likes: true, bookmarks: true } },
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
    const rawRelated =
      chosenRelated.length > 0
        ? chosenRelated
        : await this.relatedByTags(
            post.id,
            post.tags.map((tag) => tag.id),
          );
    const related = rawRelated.map(toRelatedPublic);

    const normalizedViewer = viewerEmail?.trim().toLowerCase() || undefined;
    const [likedRow, bookmarkedRow, subscriberRow, views] = await Promise.all([
      normalizedViewer
        ? this.prisma.postLike.findUnique({
            where: {
              postId_userEmail: {
                postId: post.id,
                userEmail: normalizedViewer,
              },
            },
          })
        : Promise.resolve(null),
      normalizedViewer
        ? this.prisma.postBookmark.findUnique({
            where: {
              postId_userEmail: {
                postId: post.id,
                userEmail: normalizedViewer,
              },
            },
          })
        : Promise.resolve(null),
      normalizedViewer
        ? this.prisma.blogSubscriber.findUnique({
            where: { email: normalizedViewer },
            select: { status: true },
          })
        : Promise.resolve(null),
      this.viewCounts([slug]),
    ]);

    return {
      ...withReferences(rest),
      related,
      likeCount: _count.likes,
      likedByMe: Boolean(likedRow),
      bookmarkCount: _count.bookmarks,
      bookmarkedByMe: Boolean(bookmarkedRow),
      subscribedByMe: subscriberRow?.status === 'Active',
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
    const normalized = userEmail.trim().toLowerCase();
    const post = await this.prisma.post.findUnique({
      where: { slug },
      select: { id: true, published: true },
    });
    if (!post || !post.published) {
      throw new NotFoundException(`Post "${slug}" not found`);
    }
    const existing = await this.prisma.postLike.findUnique({
      where: { postId_userEmail: { postId: post.id, userEmail: normalized } },
    });

    if (existing) {
      await this.prisma.postLike.delete({ where: { id: existing.id } });
    } else {
      await this.prisma.postLike.create({
        data: { postId: post.id, userEmail: normalized },
      });
    }

    const likeCount = await this.prisma.postLike.count({
      where: { postId: post.id },
    });
    return { liked: !existing, likeCount };
  }

  /** Toggles a bookmark/save for `userEmail` on a published `slug`. */
  async toggleBookmark(
    slug: string,
    userEmail: string,
  ): Promise<{ bookmarked: boolean; bookmarkCount: number }> {
    const normalized = userEmail.trim().toLowerCase();
    const post = await this.prisma.post.findUnique({
      where: { slug },
      select: { id: true, published: true },
    });
    if (!post || !post.published) {
      throw new NotFoundException(`Post "${slug}" not found`);
    }

    const existing = await this.prisma.postBookmark.findUnique({
      where: { postId_userEmail: { postId: post.id, userEmail: normalized } },
    });

    if (existing) {
      await this.prisma.postBookmark.delete({ where: { id: existing.id } });
    } else {
      await this.prisma.postBookmark.create({
        data: { postId: post.id, userEmail: normalized },
      });
    }

    const bookmarkCount = await this.prisma.postBookmark.count({
      where: { postId: post.id },
    });
    return { bookmarked: !existing, bookmarkCount };
  }

  /**
   * Returns only the verified user's own saved/liked published post slugs and
   * active newsletter subscription state.
   */
  async getMyInteractions(userEmail: string): Promise<{
    bookmarkedSlugs: string[];
    likedSlugs: string[];
    subscribed: boolean;
  }> {
    const normalized = userEmail.trim().toLowerCase();
    const [bookmarks, likes, subscriber] = await Promise.all([
      this.prisma.postBookmark.findMany({
        where: { userEmail: normalized, post: { published: true } },
        orderBy: { createdAt: 'desc' },
        select: { post: { select: { slug: true } } },
      }),
      this.prisma.postLike.findMany({
        where: { userEmail: normalized, post: { published: true } },
        orderBy: { createdAt: 'desc' },
        select: { post: { select: { slug: true } } },
      }),
      this.prisma.blogSubscriber.findUnique({
        where: { email: normalized },
        select: { status: true },
      }),
    ]);

    return {
      bookmarkedSlugs: bookmarks.map((row) => row.post.slug),
      likedSlugs: likes.map((row) => row.post.slug),
      subscribed: subscriber?.status === 'Active',
    };
  }

  /**
   * Subscribes an email to blog publication alerts. Always returns the same
   * neutral shape to avoid leaking whether an address is already registered,
   * and skips re-sending mail for already-active subscribers to prevent
   * email-bombing.
   */
  async subscribeNewsletter(
    rawEmail: string,
    honeypot?: string,
  ): Promise<{ subscribed: boolean }> {
    if (honeypot && honeypot.trim().length > 0) {
      return { subscribed: true };
    }

    const newsletterSettings = this.siteSettings
      ? await this.siteSettings.getBlogNewsletterSettings()
      : null;
    if (newsletterSettings && !newsletterSettings.enabled) {
      throw new ForbiddenException(
        'Langganan artikel blog sedang dinonaktifkan.',
      );
    }

    const email = rawEmail.trim().toLowerCase();
    const existing = await this.prisma.blogSubscriber.findUnique({
      where: { email },
      select: { id: true, status: true },
    });

    if (existing?.status === 'Active') {
      return { subscribed: true };
    }

    const rawToken = randomBytes(32).toString('base64url');
    const unsubscribeTokenHash = hashUnsubscribeToken(rawToken);
    const now = new Date();

    if (existing) {
      await this.prisma.blogSubscriber.update({
        where: { id: existing.id },
        data: {
          status: 'Active',
          unsubscribeTokenHash,
          subscribedAt: now,
          unsubscribedAt: null,
        },
      });
    } else {
      await this.prisma.blogSubscriber.create({
        data: {
          email,
          status: 'Active',
          unsubscribeTokenHash,
          subscribedAt: now,
        },
      });
    }

    if (
      this.newsletterMailer &&
      (newsletterSettings ? newsletterSettings.sendWelcomeEmail : true)
    ) {
      void this.newsletterMailer.sendWelcomeEmail(email, rawToken);
    }

    return { subscribed: true };
  }

  /** Authenticated user unsubscribes their own verified email. */
  async unsubscribeNewsletterByEmail(
    userEmail: string,
  ): Promise<{ subscribed: boolean }> {
    const email = userEmail.trim().toLowerCase();
    await this.prisma.blogSubscriber.updateMany({
      where: { email, status: 'Active' },
      data: { status: 'Unsubscribed', unsubscribedAt: new Date() },
    });
    return { subscribed: false };
  }

  /**
   * Token-authenticated unsubscribe (from an email link). Always returns a
   * uniform response so callers cannot oracle-probe token validity.
   */
  async unsubscribeNewsletterByToken(
    rawToken: string,
  ): Promise<{ unsubscribed: boolean }> {
    const trimmed = rawToken.trim();
    if (!UNSUBSCRIBE_TOKEN_RE.test(trimmed)) {
      return { unsubscribed: true };
    }
    const tokenHash = hashUnsubscribeToken(trimmed);
    const rotatedHash = hashUnsubscribeToken(
      randomBytes(32).toString('base64url'),
    );
    await this.prisma.blogSubscriber.updateMany({
      where: { unsubscribeTokenHash: tokenHash, status: 'Active' },
      data: {
        status: 'Unsubscribed',
        unsubscribedAt: new Date(),
        // Rotate hash on use so the one-time token cannot be replayed later.
        unsubscribeTokenHash: rotatedHash,
      },
    });
    return { unsubscribed: true };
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
    if (created.published) {
      void this.maybeAutoNotifyOnPublish(created);
    }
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
    if (!before.published && updated.published) {
      void this.maybeAutoNotifyOnPublish(updated);
    }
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

  // --- Admin subscriber & related blog management ---

  private async maybeAutoNotifyOnPublish(post: {
    slug: string;
    title: string;
    summary: string;
  }) {
    if (!this.siteSettings || !this.newsletterMailer?.isSmtpConfigured()) {
      return;
    }
    try {
      const settings = await this.siteSettings.getBlogNewsletterSettings();
      if (!settings.enabled || !settings.autoNotifyOnPublish) return;
      await this.broadcastToSubscribers({ postSlug: post.slug });
    } catch (error) {
      this.logger.warn(
        `Auto-notify subscribers on publish failed for ${post.slug}: ${(error as Error).message}`,
      );
    }
  }

  async getSubscribersOverviewForAdmin() {
    const now = Date.now();
    const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    const [subscribers, allPosts, pendingComments] = await Promise.all([
      this.prisma.blogSubscriber.findMany({
        orderBy: { subscribedAt: 'desc' },
        select: {
          id: true,
          email: true,
          status: true,
          subscribedAt: true,
          unsubscribedAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.post.findMany({
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        select: {
          id: true,
          slug: true,
          title: true,
          summary: true,
          published: true,
          publishedAt: true,
          scheduledAt: true,
          createdAt: true,
          updatedAt: true,
          categories: { select: { name: true, slug: true } },
          _count: {
            select: { likes: true, bookmarks: true, comments: true },
          },
        },
      }),
      this.prisma.comment.count({ where: { status: 'Pending' } }),
    ]);

    const emails = subscribers.map((row) => row.email);
    const [siteUsers, likeGroups, bookmarkGroups, commentGroups] =
      emails.length > 0
        ? await Promise.all([
            this.prisma.siteUser.findMany({
              where: { email: { in: emails } },
              select: {
                email: true,
                name: true,
                picture: true,
                lastLoginAt: true,
                loginCount: true,
              },
            }),
            this.prisma.postLike.groupBy({
              by: ['userEmail'],
              where: { userEmail: { in: emails } },
              _count: { _all: true },
            }),
            this.prisma.postBookmark.groupBy({
              by: ['userEmail'],
              where: { userEmail: { in: emails } },
              _count: { _all: true },
            }),
            this.prisma.comment.groupBy({
              by: ['authorEmail'],
              where: { authorEmail: { in: emails } },
              _count: { _all: true },
            }),
          ])
        : [[], [], [], []];

    const userMap = new Map(siteUsers.map((u) => [u.email, u]));
    const likesMap = new Map(
      likeGroups.map((g) => [g.userEmail, g._count._all]),
    );
    const bookmarksMap = new Map(
      bookmarkGroups.map((g) => [g.userEmail, g._count._all]),
    );
    const commentsMap = new Map(
      commentGroups.map((g) => [g.authorEmail, g._count._all]),
    );

    const enrichedSubscribers = subscribers.map((sub) => {
      const siteUser = userMap.get(sub.email) ?? null;
      return {
        ...sub,
        user: siteUser
          ? {
              name: siteUser.name,
              picture: siteUser.picture,
              lastLoginAt: siteUser.lastLoginAt,
              loginCount: siteUser.loginCount,
            }
          : null,
        engagement: {
          likes: likesMap.get(sub.email) ?? 0,
          bookmarks: bookmarksMap.get(sub.email) ?? 0,
          comments: commentsMap.get(sub.email) ?? 0,
        },
      };
    });

    const publishedPosts = allPosts.filter((p) => p.published);
    const scheduledPosts = allPosts.filter(
      (p) => !p.published && p.scheduledAt && p.scheduledAt.getTime() > now,
    );
    const draftPosts = allPosts.filter(
      (p) => !p.published && !(p.scheduledAt && p.scheduledAt.getTime() > now),
    );

    const viewsBySlug = await this.viewCounts(
      publishedPosts.map((post) => post.slug),
    );

    let totalViews = 0;
    let totalLikes = 0;
    let totalBookmarks = 0;
    let totalComments = 0;

    const postMetrics = allPosts.map((post) => {
      const viewCount = post.published ? (viewsBySlug.get(post.slug) ?? 0) : 0;
      const likeCount = post._count.likes;
      const bookmarkCount = post._count.bookmarks;
      const commentCount = post._count.comments;
      totalViews += viewCount;
      totalLikes += likeCount;
      totalBookmarks += bookmarkCount;
      totalComments += commentCount;
      return {
        id: post.id,
        slug: post.slug,
        title: post.title,
        summary: post.summary,
        published: post.published,
        publishedAt: post.publishedAt,
        scheduledAt: post.scheduledAt,
        updatedAt: post.updatedAt,
        categories: post.categories,
        viewCount,
        likeCount,
        bookmarkCount,
        commentCount,
      };
    });

    const topPosts = postMetrics
      .filter((p) => p.published)
      .sort(
        (a, b) =>
          b.viewCount +
          b.likeCount * 3 +
          b.bookmarkCount * 3 -
          (a.viewCount + a.likeCount * 3 + a.bookmarkCount * 3),
      )
      .slice(0, 8);

    const activeSubscribers = subscribers.filter(
      (s) => s.status === 'Active',
    ).length;

    return {
      subscribers: enrichedSubscribers,
      summary: {
        totalSubscribers: subscribers.length,
        activeSubscribers,
        unsubscribedCount: subscribers.length - activeSubscribers,
        newLast7Days: subscribers.filter(
          (s) => s.status === 'Active' && s.subscribedAt >= sevenDaysAgo,
        ).length,
        newLast30Days: subscribers.filter(
          (s) => s.status === 'Active' && s.subscribedAt >= thirtyDaysAgo,
        ).length,
        smtpConfigured: Boolean(this.newsletterMailer?.isSmtpConfigured()),
      },
      blogStats: {
        totalPosts: allPosts.length,
        publishedPosts: publishedPosts.length,
        draftPosts: draftPosts.length,
        scheduledPosts: scheduledPosts.length,
        totalViews,
        totalLikes,
        totalBookmarks,
        totalComments,
        pendingComments,
        topPosts,
        posts: postMetrics,
      },
    };
  }

  async createSubscriberByAdmin(dto: CreateSubscriberDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.blogSubscriber.findUnique({
      where: { email },
    });

    const rawToken = randomBytes(32).toString('base64url');
    const unsubscribeTokenHash = hashUnsubscribeToken(rawToken);
    const now = new Date();

    const record = existing
      ? await this.prisma.blogSubscriber.update({
          where: { id: existing.id },
          data: {
            status: 'Active',
            unsubscribeTokenHash,
            subscribedAt:
              existing.status === 'Active' ? existing.subscribedAt : now,
            unsubscribedAt: null,
          },
          select: {
            id: true,
            email: true,
            status: true,
            subscribedAt: true,
            unsubscribedAt: true,
            updatedAt: true,
          },
        })
      : await this.prisma.blogSubscriber.create({
          data: {
            email,
            status: 'Active',
            unsubscribeTokenHash,
            subscribedAt: now,
          },
          select: {
            id: true,
            email: true,
            status: true,
            subscribedAt: true,
            unsubscribedAt: true,
            updatedAt: true,
          },
        });

    if (dto.sendWelcome && this.newsletterMailer) {
      void this.newsletterMailer.sendWelcomeEmail(email, rawToken);
    }
    return record;
  }

  async updateSubscriberStatusByAdmin(
    id: string,
    status: 'Active' | 'Unsubscribed',
  ) {
    const existing = await this.prisma.blogSubscriber.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`Subscriber "${id}" not found`);
    }

    const rotatedHash = hashUnsubscribeToken(
      randomBytes(32).toString('base64url'),
    );

    return this.prisma.blogSubscriber.update({
      where: { id },
      data:
        status === 'Active'
          ? {
              status: 'Active',
              unsubscribedAt: null,
              subscribedAt:
                existing.status === 'Active'
                  ? existing.subscribedAt
                  : new Date(),
            }
          : {
              status: 'Unsubscribed',
              unsubscribedAt: new Date(),
              unsubscribeTokenHash: rotatedHash,
            },
      select: {
        id: true,
        email: true,
        status: true,
        subscribedAt: true,
        unsubscribedAt: true,
        updatedAt: true,
      },
    });
  }

  async removeSubscriberByAdmin(id: string) {
    const existing = await this.prisma.blogSubscriber.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException(`Subscriber "${id}" not found`);
    }
    await this.prisma.blogSubscriber.delete({ where: { id } });
    return { deleted: true, id };
  }

  async bulkSubscribersActionByAdmin(dto: BulkSubscribersDto) {
    const ids = [...new Set(dto.ids)];
    if (dto.action === 'delete') {
      const result = await this.prisma.blogSubscriber.deleteMany({
        where: { id: { in: ids } },
      });
      return { affected: result.count };
    }
    if (dto.action === 'activate') {
      const result = await this.prisma.blogSubscriber.updateMany({
        where: { id: { in: ids } },
        data: { status: 'Active', unsubscribedAt: null },
      });
      return { affected: result.count };
    }
    const result = await this.prisma.blogSubscriber.updateMany({
      where: { id: { in: ids } },
      data: { status: 'Unsubscribed', unsubscribedAt: new Date() },
    });
    return { affected: result.count };
  }

  async broadcastToSubscribers(dto: BroadcastSubscribersDto) {
    if (!this.newsletterMailer?.isSmtpConfigured()) {
      throw new BadRequestException(
        'SMTP belum dikonfigurasi di server, sehingga email broadcast belum dapat dikirim.',
      );
    }

    const baseUrl = (
      process.env.FRONTEND_URL?.trim() || 'https://ilhamfirmanashari.my.id'
    ).replace(/\/+$/, '');

    let subject = dto.subject?.trim() || '';
    let heading = subject;
    let paragraphs: string[] = [];
    let cta: { labelId: string; labelEn: string; url: string } | undefined;

    if (dto.postSlug?.trim()) {
      const post = await this.prisma.post.findUnique({
        where: { slug: dto.postSlug.trim() },
        select: { slug: true, title: true, summary: true, published: true },
      });
      if (!post || !post.published) {
        throw new NotFoundException(
          'Artikel yang dipilih tidak ditemukan atau belum dipublikasikan.',
        );
      }
      subject = subject || `Artikel Baru: ${post.title}`;
      heading = post.title;
      paragraphs = [
        dto.body?.trim() || post.summary,
        'Kunjungi blog untuk membaca pembahasan lengkap dan berdiskusi di kolom komentar.',
      ];
      cta = {
        labelId: 'Baca Artikel Sekarang',
        labelEn: 'Read Article Now',
        url: `${baseUrl}/blogs/${encodeURIComponent(post.slug)}`,
      };
    } else {
      if (!subject || !dto.body?.trim()) {
        throw new BadRequestException(
          'Pilih artikel atau isi subjek dan isi pesan broadcast.',
        );
      }
      paragraphs = dto.body
        .trim()
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);
    }

    if (dto.testEmail?.trim()) {
      const testRecipient = dto.testEmail.trim().toLowerCase();
      const previewToken = randomBytes(32).toString('base64url');
      const ok = await this.newsletterMailer.sendBroadcastEmail({
        recipient: testRecipient,
        rawUnsubscribeToken: previewToken,
        subject: `[TEST] ${subject}`,
        heading,
        paragraphs,
        cta,
      });
      return { attempted: 1, sent: ok ? 1 : 0, failed: ok ? 0 : 1, test: true };
    }

    const active = await this.prisma.blogSubscriber.findMany({
      where: { status: 'Active' },
      select: { id: true, email: true },
    });

    let sent = 0;
    let failed = 0;

    for (const sub of active) {
      const rawToken = randomBytes(32).toString('base64url');
      const unsubscribeTokenHash = hashUnsubscribeToken(rawToken);
      await this.prisma.blogSubscriber.update({
        where: { id: sub.id },
        data: { unsubscribeTokenHash },
      });
      const ok = await this.newsletterMailer.sendBroadcastEmail({
        recipient: sub.email,
        rawUnsubscribeToken: rawToken,
        subject,
        heading,
        paragraphs,
        cta,
      });
      if (ok) sent += 1;
      else failed += 1;
    }

    return { attempted: active.length, sent, failed, test: false };
  }
}
