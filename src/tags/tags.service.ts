import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTagDto } from './dto/create-tag.dto';
import { UpdateTagDto } from './dto/update-tag.dto';

@Injectable()
export class TagsService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    const tags = await this.prisma.tag.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { posts: true } },
        posts: {
          select: { updatedAt: true },
          orderBy: { updatedAt: 'desc' },
          take: 1,
        },
      },
    });
    return tags.map(({ posts, ...tag }) => ({
      ...tag,
      lastUsedAt: posts[0]?.updatedAt ?? null,
    }));
  }

  async findOneAny(id: string) {
    const item = await this.prisma.tag.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Tag "${id}" not found`);
    return item;
  }

  create(dto: CreateTagDto) {
    return this.prisma.tag.create({ data: dto });
  }

  async update(id: string, dto: UpdateTagDto) {
    await this.findOneAny(id);
    return this.prisma.tag.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOneAny(id);
    return this.prisma.tag.delete({ where: { id } });
  }

  /** Reassigns every post using a source tag onto the target tag, then
   * deletes the source tags — the write-side of "Gabungkan Duplikat". */
  async merge(targetId: string, sourceIds: string[]) {
    const uniqueSourceIds = [...new Set(sourceIds)].filter(
      (id) => id !== targetId,
    );
    if (uniqueSourceIds.length === 0) {
      throw new BadRequestException('No distinct source tags to merge');
    }

    await this.findOneAny(targetId);
    const sourceTags = await this.prisma.tag.findMany({
      where: { id: { in: uniqueSourceIds } },
      include: { posts: { select: { id: true } } },
    });
    if (sourceTags.length !== uniqueSourceIds.length) {
      throw new NotFoundException('One or more source tags not found');
    }

    const postIds = new Set<string>();
    for (const tag of sourceTags) {
      for (const post of tag.posts) postIds.add(post.id);
    }

    if (postIds.size > 0) {
      await this.prisma.tag.update({
        where: { id: targetId },
        data: { posts: { connect: [...postIds].map((id) => ({ id })) } },
      });
    }
    await this.prisma.tag.deleteMany({
      where: { id: { in: uniqueSourceIds } },
    });

    return this.findOneAny(targetId);
  }
}
