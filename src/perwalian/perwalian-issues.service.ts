import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { sanitizeUploadFilename } from '../common/upload-safety';
import { CreatePerwalianIssueDto } from './dto/create-perwalian-issue.dto';
import { UpdatePerwalianIssueDto } from './dto/update-perwalian-issue.dto';
import {
  deletePerwalianIssueFile,
  extensionForIssueAttachment,
  perwalianIssueFilePath,
  writePerwalianIssueFile,
} from './perwalian-issue-storage';
import { normalizePerwalianEmail } from './perwalian.service';

@Injectable()
export class PerwalianIssuesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    email: string,
    dto: CreatePerwalianIssueDto,
    file?: Express.Multer.File,
  ) {
    const normalized = normalizePerwalianEmail(email);
    // Same gate as the chatbot itself: only an approved allow-list entry.
    const student = await this.prisma.perwalianStudent.findUnique({
      where: { email: normalized },
    });
    if (!student) {
      throw new ForbiddenException(
        'Kamu belum terdaftar sebagai mahasiswa wali.',
      );
    }

    const extension = file ? extensionForIssueAttachment(file.mimetype) : null;
    if (file && !extension) {
      throw new BadRequestException(
        'Tipe file tidak didukung. Gunakan PNG, JPG, atau PDF.',
      );
    }

    const issue = await this.prisma.perwalianIssue.create({
      data: {
        studentEmail: normalized,
        nim: student.nim,
        category: dto.category,
        priority: dto.priority,
        title: dto.title.trim(),
        description: dto.description.trim(),
      },
    });
    if (!file || !extension) return issue;

    try {
      writePerwalianIssueFile(issue.id, extension, file.buffer);
    } catch (error) {
      await this.prisma.perwalianIssue.delete({ where: { id: issue.id } });
      throw error;
    }
    return this.prisma.perwalianIssue.update({
      where: { id: issue.id },
      data: {
        attachmentExt: extension,
        attachmentName: sanitizeUploadFilename(
          file.originalname,
          `lampiran${extension}`,
        ),
      },
    });
  }

  findByEmail(email: string) {
    return this.prisma.perwalianIssue.findMany({
      where: { studentEmail: normalizePerwalianEmail(email) },
      orderBy: { createdAt: 'desc' },
    });
  }

  findAll(status?: string) {
    return this.prisma.perwalianIssue.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOneAny(id: string) {
    const issue = await this.prisma.perwalianIssue.findUnique({
      where: { id },
    });
    if (!issue) throw new NotFoundException('Kendala tidak ditemukan.');
    return issue;
  }

  /** An issue filed by someone else 404s exactly like a missing id. */
  async findOneForStudent(email: string, id: string) {
    const issue = await this.findOneAny(id);
    if (issue.studentEmail !== normalizePerwalianEmail(email)) {
      throw new NotFoundException('Kendala tidak ditemukan.');
    }
    return issue;
  }

  async update(id: string, dto: UpdatePerwalianIssueDto) {
    await this.findOneAny(id);
    return this.prisma.perwalianIssue.update({
      where: { id },
      data: {
        status: dto.status,
        ...(dto.adminNote !== undefined
          ? { adminNote: dto.adminNote.trim() || null }
          : {}),
        reviewedAt: new Date(),
      },
    });
  }

  async remove(id: string) {
    const issue = await this.findOneAny(id);
    if (issue.attachmentExt) {
      deletePerwalianIssueFile(issue.id, issue.attachmentExt);
    }
    await this.prisma.perwalianIssue.delete({ where: { id } });
    return { success: true };
  }

  attachmentFilePath(issue: {
    id: string;
    attachmentExt: string | null;
  }): string | null {
    if (!issue.attachmentExt) return null;
    return perwalianIssueFilePath(issue.id, issue.attachmentExt);
  }
}
