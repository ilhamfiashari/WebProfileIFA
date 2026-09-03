import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { writeFileSync } from 'fs';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCourseMaterialDto } from './dto/create-course-material.dto';
import { UpdateCourseMaterialDto } from './dto/update-course-material.dto';
import {
  courseMaterialFilePath,
  deleteCourseMaterialFile,
  ensureCourseMaterialsUploadDir,
} from './course-material-storage';

@Injectable()
export class CourseMaterialsService {
  constructor(private readonly prisma: PrismaService) {}

  findPublished(courseId: string) {
    return this.prisma.courseMaterial.findMany({
      where: { courseId, published: true, course: { published: true } },
      orderBy: { meetingNumber: 'asc' },
    });
  }

  findAll(courseId: string) {
    return this.prisma.courseMaterial.findMany({
      where: { courseId },
      orderBy: { meetingNumber: 'asc' },
    });
  }

  async findOneAny(id: string) {
    const item = await this.prisma.courseMaterial.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Course material "${id}" not found`);
    return item;
  }

  async create(dto: CreateCourseMaterialDto) {
    await this.ensureCourse(dto.courseId);
    try {
      return await this.prisma.courseMaterial.create({
        data: {
          ...this.toData(dto),
          courseId: dto.courseId,
          meetingNumber: dto.meetingNumber,
          title: dto.title.trim(),
        },
      });
    } catch (error) {
      this.handleDuplicate(error, dto.meetingNumber);
      throw error;
    }
  }

  async update(id: string, dto: UpdateCourseMaterialDto) {
    const current = await this.findOneAny(id);
    if (dto.courseId) await this.ensureCourse(dto.courseId);
    try {
      return await this.prisma.courseMaterial.update({
        where: { id },
        data: this.toData(dto),
      });
    } catch (error) {
      this.handleDuplicate(error, dto.meetingNumber ?? current.meetingNumber);
      throw error;
    }
  }

  async remove(id: string) {
    await this.findOneAny(id);
    deleteCourseMaterialFile(id);
    return this.prisma.courseMaterial.delete({ where: { id } });
  }

  async saveFile(id: string, file: Express.Multer.File) {
    await this.findOneAny(id);
    ensureCourseMaterialsUploadDir();
    writeFileSync(courseMaterialFilePath(id), file.buffer);
    return this.prisma.courseMaterial.update({
      where: { id },
      data: { materialUrl: `/courses/materials/file/${id}` },
    });
  }

  async removeFile(id: string) {
    await this.findOneAny(id);
    deleteCourseMaterialFile(id);
    return this.prisma.courseMaterial.update({
      where: { id },
      data: { materialUrl: null },
    });
  }

  private async ensureCourse(courseId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true },
    });
    if (!course) throw new NotFoundException(`Course "${courseId}" not found`);
  }

  private toData(dto: CreateCourseMaterialDto | UpdateCourseMaterialDto) {
    const clean = (value: string | undefined) =>
      value === undefined ? undefined : value.trim();

    return {
      ...dto,
      phase: clean(dto.phase) || null,
      title: clean(dto.title),
      overview: clean(dto.overview),
      objectives: clean(dto.objectives),
      topics: clean(dto.topics),
      activity: clean(dto.activity),
      deliverable: clean(dto.deliverable),
      assessment: clean(dto.assessment),
      readingScope: clean(dto.readingScope) || null,
      references: clean(dto.references),
      releaseAt: dto.releaseAt ? new Date(dto.releaseAt) : undefined,
    };
  }

  private handleDuplicate(error: unknown, meetingNumber: number) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        `Pertemuan ${meetingNumber} sudah ada untuk mata kuliah ini`,
      );
    }
  }
}
