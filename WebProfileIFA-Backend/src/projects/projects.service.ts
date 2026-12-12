import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(private prisma: PrismaService) {}

  findPublished() {
    return this.prisma.project.findMany({
      where: { published: true },
      orderBy: { publishedAt: 'desc' },
    });
  }

  findAll() {
    return this.prisma.project.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async findPublishedBySlug(slug: string) {
    const project = await this.prisma.project.findUnique({ where: { slug } });
    if (!project || !project.published) {
      throw new NotFoundException(`Project "${slug}" not found`);
    }
    return project;
  }

  async findBySlugAny(slug: string) {
    const project = await this.prisma.project.findUnique({ where: { slug } });
    if (!project) throw new NotFoundException(`Project "${slug}" not found`);
    return project;
  }

  create(dto: CreateProjectDto) {
    return this.prisma.project.create({
      data: {
        ...dto,
        publishedAt: dto.published ? new Date() : null,
      },
    });
  }

  async update(slug: string, dto: UpdateProjectDto) {
    await this.findBySlugAny(slug);
    return this.prisma.project.update({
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
    return this.prisma.project.delete({ where: { slug } });
  }
}
