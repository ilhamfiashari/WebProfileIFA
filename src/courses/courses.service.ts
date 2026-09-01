import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

@Injectable()
export class CoursesService {
  constructor(private prisma: PrismaService) {}

  private normalizeName(name: string) {
    return name.trim().replace(/\s+/g, ' ');
  }

  private async ensureUniqueName(name: string, excludeId?: string) {
    const normalized = this.normalizeName(name).toLocaleLowerCase('id-ID');
    const courses = await this.prisma.course.findMany({
      select: { id: true, name: true },
    });
    const duplicate = courses.find(
      (course) =>
        course.id !== excludeId &&
        this.normalizeName(course.name).toLocaleLowerCase('id-ID') ===
          normalized,
    );

    if (duplicate) {
      throw new ConflictException(`Course "${name}" already exists`);
    }
  }

  async findPublished() {
    const courses = await this.prisma.course.findMany({
      where: { published: true },
      orderBy: { order: 'asc' },
      include: {
        _count: { select: { materials: { where: { published: true } } } },
      },
    });
    return courses.map(({ _count, ...course }) => ({
      ...course,
      materialCount: _count.materials,
      hasMaterials: _count.materials > 0,
    }));
  }

  async findAll() {
    const courses = await this.prisma.course.findMany({
      orderBy: { order: 'asc' },
      include: { _count: { select: { materials: true } } },
    });
    return courses.map(({ _count, ...course }) => ({
      ...course,
      materialCount: _count.materials,
    }));
  }

  async findOneAny(id: string) {
    const item = await this.prisma.course.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Course "${id}" not found`);
    return item;
  }

  async create(dto: CreateCourseDto) {
    const name = this.normalizeName(dto.name);
    await this.ensureUniqueName(name);
    return this.prisma.course.create({ data: { ...dto, name } });
  }

  async update(id: string, dto: UpdateCourseDto) {
    await this.findOneAny(id);
    const name = dto.name ? this.normalizeName(dto.name) : undefined;
    if (name) await this.ensureUniqueName(name, id);
    return this.prisma.course.update({
      where: { id },
      data: { ...dto, ...(name && { name }) },
    });
  }

  async remove(id: string) {
    await this.findOneAny(id);
    return this.prisma.course.delete({ where: { id } });
  }
}
