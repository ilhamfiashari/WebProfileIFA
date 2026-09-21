import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'crypto';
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

/** Constant-time comparison, so response timing says nothing about the code. */
function safeEqual(a: string, b: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

@Injectable()
export class CourseMaterialsService {
  constructor(private readonly prisma: PrismaService) {}

  // Explicit select: this feeds the public course-materials list, so the
  // access code itself must never be included, only whether one is required.
  findPublished(courseId: string) {
    return this.prisma.courseMaterial.findMany({
      where: { courseId, published: true, course: { published: true } },
      orderBy: { meetingNumber: 'asc' },
      select: {
        id: true,
        courseId: true,
        meetingNumber: true,
        phase: true,
        title: true,
        overview: true,
        objectives: true,
        topics: true,
        activity: true,
        deliverable: true,
        assessment: true,
        readingScope: true,
        references: true,
        materialUrl: true,
        releaseAt: true,
        published: true,
        createdAt: true,
        updatedAt: true,
        accessCodeEnabled: true,
      },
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

  /** Checks a submitted access code and, on match, remembers the grant for that email. */
  async verifyAccessCode(id: string, code: string, email: string) {
    const material = await this.findOneAny(id);
    if (!material.accessCodeEnabled) return { granted: true };
    if (!material.accessCode) return { granted: false };

    const normalized = code.trim().toUpperCase();
    if (!normalized || !safeEqual(normalized, material.accessCode)) {
      return { granted: false };
    }

    await this.prisma.courseMaterialAccessGrant.upsert({
      where: { materialId_email: { materialId: id, email } },
      update: {},
      create: { materialId: id, email },
    });
    return { granted: true };
  }

  /** Whether this email may skip the access-code prompt for this material. */
  async hasAccessGrant(id: string, email: string) {
    if (!email) return false;
    const grant = await this.prisma.courseMaterialAccessGrant.findUnique({
      where: { materialId_email: { materialId: id, email } },
    });
    return !!grant;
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
      accessCode:
        dto.accessCode === undefined
          ? undefined
          : clean(dto.accessCode)?.toUpperCase() || null,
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
