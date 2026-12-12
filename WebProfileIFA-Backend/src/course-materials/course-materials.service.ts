import {
  BadRequestException,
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
  courseMaterialFileDiskPath,
  deleteCourseMaterialFileFromDisk,
  ensureCourseMaterialsUploadDir,
} from './course-material-storage';

/** Constant-time comparison, so response timing says nothing about the code. */
function safeEqual(a: string, b: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

// A generous ceiling, not a real-world expectation — just there so nothing
// can pile up an unbounded number of rows/files onto one meeting.
const MAX_FILES_PER_MATERIAL = 30;
const FILES_ORDER_BY = { order: 'asc' as const };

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
        releaseAt: true,
        published: true,
        createdAt: true,
        updatedAt: true,
        accessCodeEnabled: true,
        files: {
          select: { id: true, originalName: true, order: true },
          orderBy: FILES_ORDER_BY,
        },
      },
    });
  }

  findAll(courseId: string) {
    return this.prisma.courseMaterial.findMany({
      where: { courseId },
      orderBy: { meetingNumber: 'asc' },
      include: { files: { orderBy: FILES_ORDER_BY } },
    });
  }

  async findOneAny(id: string) {
    const item = await this.prisma.courseMaterial.findUnique({
      where: { id },
      include: { files: { orderBy: FILES_ORDER_BY } },
    });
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
    const material = await this.findOneAny(id);
    for (const file of material.files)
      deleteCourseMaterialFileFromDisk(file.id);
    return this.prisma.courseMaterial.delete({ where: { id } });
  }

  async listFiles(materialId: string) {
    await this.findOneAny(materialId);
    return this.prisma.courseMaterialFile.findMany({
      where: { materialId },
      orderBy: FILES_ORDER_BY,
    });
  }

  async addFiles(materialId: string, files: Express.Multer.File[]) {
    if (!Array.isArray(files)) {
      throw new BadRequestException('No file uploaded');
    }
    const material = await this.findOneAny(materialId);
    if (material.files.length + files.length > MAX_FILES_PER_MATERIAL) {
      throw new BadRequestException(
        `A meeting can hold at most ${MAX_FILES_PER_MATERIAL} files`,
      );
    }
    ensureCourseMaterialsUploadDir();
    let nextOrder = material.files.length;
    const created: {
      id: string;
      originalName: string | null;
      order: number;
    }[] = [];
    for (const file of files) {
      const row = await this.prisma.courseMaterialFile.create({
        data: {
          materialId,
          originalName: file.originalname || null,
          order: nextOrder,
        },
      });
      nextOrder += 1;
      try {
        writeFileSync(courseMaterialFileDiskPath(row.id), file.buffer);
      } catch (error) {
        // Don't leave a DB row pointing at a file that was never written.
        await this.prisma.courseMaterialFile.delete({ where: { id: row.id } });
        throw error;
      }
      created.push(row);
    }
    return created;
  }

  async addLink(materialId: string, url: string, title?: string) {
    const material = await this.findOneAny(materialId);
    if (material.files.length >= MAX_FILES_PER_MATERIAL) {
      throw new BadRequestException(
        `A meeting can hold at most ${MAX_FILES_PER_MATERIAL} files`,
      );
    }
    return this.prisma.courseMaterialFile.create({
      data: {
        materialId,
        originalName: title?.trim() || null,
        externalUrl: url,
        order: material.files.length,
      },
    });
  }

  async removeFile(materialId: string, fileId: string) {
    const file = await this.getFileRecord(materialId, fileId);
    if (!file.externalUrl) deleteCourseMaterialFileFromDisk(file.id);
    await this.prisma.courseMaterialFile.delete({ where: { id: file.id } });
    return { success: true };
  }

  /** Scoped to materialId so a file id can't be used to reach a file under a
   * different (possibly unpublished/gated) material. */
  async getFileRecord(materialId: string, fileId: string) {
    const file = await this.prisma.courseMaterialFile.findUnique({
      where: { id: fileId },
    });
    if (!file || file.materialId !== materialId) {
      throw new NotFoundException(
        `File "${fileId}" not found for material "${materialId}"`,
      );
    }
    return file;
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

  /** Whether `email` (which may be absent) may see this material's content
   * right now: published, past its release date, and — if access-code
   * gated — already granted. Shared by getReleaseInfo (which reports the
   * individual reasons to the Next.js download gate) and getFile (which
   * enforces the same rule itself, rather than trusting that upstream gate
   * alone). */
  async isEntitled(
    material: Pick<
      Awaited<ReturnType<typeof this.findOneAny>>,
      'id' | 'published' | 'releaseAt' | 'accessCodeEnabled'
    >,
    email?: string,
  ): Promise<boolean> {
    if (!material.published) return false;
    if (material.releaseAt && material.releaseAt > new Date()) return false;
    if (material.accessCodeEnabled) {
      return email ? this.hasAccessGrant(material.id, email) : false;
    }
    return true;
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
