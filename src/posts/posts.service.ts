import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';

@Injectable()
export class PostsService {
  constructor(private prisma: PrismaService) {}

  findPublished() {
    return this.prisma.post.findMany({
      where: { published: true },
      orderBy: { publishedAt: 'desc' },
    });
  }

  findAll() {
    return this.prisma.post.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async findPublishedBySlug(slug: string) {
    const post = await this.prisma.post.findUnique({ where: { slug } });
    if (!post || !post.published) {
      throw new NotFoundException(`Post "${slug}" not found`);
    }
    return post;
  }

  async findBySlugAny(slug: string) {
    const post = await this.prisma.post.findUnique({ where: { slug } });
    if (!post) throw new NotFoundException(`Post "${slug}" not found`);
    return post;
  }

  create(dto: CreatePostDto) {
    return this.prisma.post.create({
      data: {
        ...dto,
        publishedAt: dto.published ? new Date() : null,
      },
    });
  }

  async update(slug: string, dto: UpdatePostDto) {
    await this.findBySlugAny(slug);
    return this.prisma.post.update({
      where: { slug },
      data: {
        ...dto,
        publishedAt:
          dto.published === true
            ? new Date()
            : dto.published === false
              ? null
              : undefined,
      },
    });
  }

  async remove(slug: string) {
    await this.findBySlugAny(slug);
    return this.prisma.post.delete({ where: { slug } });
  }
}
