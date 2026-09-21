import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto } from './dto/create-post.dto';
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
      include: { ...TAXONOMY_INCLUDE, _count: { select: { likes: true } } },
    });
    if (!post || !post.published) {
      throw new NotFoundException(`Post "${slug}" not found`);
    }

    const { _count, ...rest } = post;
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
      ...rest,
      likeCount: _count.likes,
      likedByMe,
      viewCount: views.get(slug) ?? 0,
    };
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
      include: TAXONOMY_INCLUDE,
    });
    if (!post) throw new NotFoundException(`Post "${slug}" not found`);
    return post;
  }

  create(dto: CreatePostDto) {
    const { tagNames, categoryIds, ...rest } = dto;
    return this.prisma.post.create({
      data: {
        ...rest,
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
  }

  async update(slug: string, dto: UpdatePostDto) {
    await this.findBySlugAny(slug);
    const { tagNames, categoryIds, ...rest } = dto;
    return this.prisma.post.update({
      where: { slug },
      data: {
        ...rest,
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
