import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SiteSettingsService } from '../site-settings/site-settings.service';
import { CreateCommentDto } from './dto/create-comment.dto';

const SITE_OWNER_NAME = 'Ilham Firman Ashari';

// What an anonymous visitor is allowed to see of a comment. Never widen this
// to a whole row: authorEmail is PII, and this response is serialized into
// the public page HTML, so anything selected here is world-readable.
const PUBLIC_COMMENT_FIELDS = {
  id: true,
  parentId: true,
  authorName: true,
  authorPicture: true,
  content: true,
  createdAt: true,
} as const;

@Injectable()
export class CommentsService {
  constructor(
    private prisma: PrismaService,
    private siteSettings: SiteSettingsService,
  ) {}

  // Nesting never goes past one level: replying to a reply re-parents the
  // new comment onto that reply's own top-level parent instead of stacking
  // a third level.
  private async resolveParentId(
    parentId: string | undefined,
    postId: string,
  ): Promise<string | undefined> {
    if (!parentId) return undefined;
    const parent = await this.prisma.comment.findUnique({
      where: { id: parentId },
    });
    if (!parent) throw new NotFoundException(`Comment "${parentId}" not found`);
    // A reply parented to another post's comment renders nowhere but still
    // lands in the moderation queue.
    if (parent.postId !== postId) {
      throw new BadRequestException(
        'Parent comment belongs to a different post',
      );
    }
    return parent.parentId ?? parentId;
  }

  async create(dto: CreateCommentDto) {
    const post = await this.prisma.post.findUnique({
      where: { id: dto.postId },
    });
    if (!post) throw new NotFoundException(`Post "${dto.postId}" not found`);
    if (!post.commentsEnabled) {
      throw new ForbiddenException('Comments are disabled for this post');
    }
    if (!(await this.siteSettings.getCommentsEnabled())) {
      throw new ForbiddenException('Comments are disabled site-wide');
    }
    const parentId = await this.resolveParentId(dto.parentId, dto.postId);
    return this.prisma.comment.create({ data: { ...dto, parentId } });
  }

  /** Admin replying from the moderation panel: auto-approved and always
   * attributed to the site owner, never a client-supplied identity. */
  async adminReply(commentId: string, content: string) {
    const target = await this.findOneAny(commentId);
    const parentId = target.parentId ?? commentId;
    return this.prisma.comment.create({
      data: {
        postId: target.postId,
        parentId,
        content,
        authorEmail: (process.env.ADMIN_EMAIL || 'firman.ashari@if.itera.ac.id')
          .trim()
          .toLowerCase(),
        authorName: SITE_OWNER_NAME,
        status: 'Approved',
      },
    });
  }

  async findApprovedByPost(postId: string) {
    const comments = await this.prisma.comment.findMany({
      where: { postId, status: 'Approved' },
      orderBy: { createdAt: 'asc' },
      select: PUBLIC_COMMENT_FIELDS,
    });

    const topLevel = comments.filter((c) => !c.parentId);
    const repliesByParent = new Map<string, typeof comments>();
    for (const comment of comments) {
      if (!comment.parentId) continue;
      const list = repliesByParent.get(comment.parentId) ?? [];
      list.push(comment);
      repliesByParent.set(comment.parentId, list);
    }

    return topLevel.map((comment) => ({
      ...comment,
      replies: repliesByParent.get(comment.id) ?? [],
    }));
  }

  findAllForAdmin(status?: string) {
    return this.prisma.comment.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      include: { post: { select: { title: true, slug: true } } },
    });
  }

  async findOneAny(id: string) {
    const comment = await this.prisma.comment.findUnique({ where: { id } });
    if (!comment) throw new NotFoundException(`Comment "${id}" not found`);
    return comment;
  }

  async review(id: string, status: 'Approved' | 'Spam' | 'Pending') {
    await this.findOneAny(id);
    return this.prisma.comment.update({ where: { id }, data: { status } });
  }

  async remove(id: string) {
    await this.findOneAny(id);
    return this.prisma.comment.delete({ where: { id } });
  }
}
