import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';

@Injectable()
export class CoursesService {
  constructor(private prisma: PrismaService) {}

  findPublished() {
    return this.prisma.course.findMany({
      where: { published: true },
      orderBy: { order: 'asc' },
    });
  }

  findAll() {
    return this.prisma.course.findMany({ orderBy: { order: 'asc' } });
  }

  async findOneAny(id: string) {
    const item = await this.prisma.course.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Course "${id}" not found`);
    return item;
  }

  create(dto: CreateCourseDto) {
    return this.prisma.course.create({ data: dto });
  }

  async update(id: string, dto: UpdateCourseDto) {
    await this.findOneAny(id);
    return this.prisma.course.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOneAny(id);
    return this.prisma.course.delete({ where: { id } });
  }
}
