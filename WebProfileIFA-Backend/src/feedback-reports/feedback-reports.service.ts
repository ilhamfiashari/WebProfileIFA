import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { extname } from 'path';
import { writeFileSync } from 'fs';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFeedbackReportDto } from './dto/create-feedback-report.dto';
import {
  deleteFeedbackReportFile,
  ensureFeedbackReportUploadDir,
  extensionForScreenshotMimetype,
  feedbackReportFilePath,
} from './feedback-report-storage';

@Injectable()
export class FeedbackReportsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateFeedbackReportDto, file?: Express.Multer.File) {
    const report = await this.prisma.feedbackReport.create({
      data: {
        studentEmail: dto.email.trim().toLowerCase(),
        studentName: dto.name?.trim() || null,
        type: dto.type,
        message: dto.message.trim(),
      },
    });
    if (file) {
      return this.saveScreenshot(report.id, file);
    }
    return report;
  }

  async saveScreenshot(reportId: string, file: Express.Multer.File) {
    const extension = extensionForScreenshotMimetype(file.mimetype);
    if (!extension) {
      throw new BadRequestException(
        'Tipe file tidak didukung. Gunakan PNG, JPG, atau WEBP.',
      );
    }

    ensureFeedbackReportUploadDir();
    writeFileSync(feedbackReportFilePath(reportId, extension), file.buffer);

    return this.prisma.feedbackReport.update({
      where: { id: reportId },
      data: { screenshotName: `screenshot${extension}` },
    });
  }

  findAll() {
    return this.prisma.feedbackReport.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  findByEmail(email: string) {
    return this.prisma.feedbackReport.findMany({
      where: { studentEmail: email.trim().toLowerCase() },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOneAny(id: string) {
    const item = await this.prisma.feedbackReport.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Feedback report "${id}" not found`);
    return item;
  }

  /** Ownership-scoped counterpart to findOneAny, for a student viewing
   * their own report's detail/screenshot — a report that exists but was
   * filed under a different email 404s the same way a missing id does, so
   * neither case leaks which one. */
  async findOneForStudent(email: string, id: string) {
    const item = await this.findOneAny(id);
    if (item.studentEmail !== email.trim().toLowerCase()) {
      throw new NotFoundException(`Feedback report "${id}" not found`);
    }
    return item;
  }

  async updateStatus(id: string, status: string) {
    await this.findOneAny(id);
    return this.prisma.feedbackReport.update({
      where: { id },
      data: { status, reviewedAt: new Date() },
    });
  }

  screenshotFilePath(report: {
    id: string;
    screenshotName: string | null;
  }): string | null {
    if (!report.screenshotName) return null;
    return feedbackReportFilePath(report.id, extname(report.screenshotName));
  }

  async remove(id: string) {
    const report = await this.findOneAny(id);
    if (report.screenshotName) {
      deleteFeedbackReportFile(report.id, extname(report.screenshotName));
    }
    await this.prisma.feedbackReport.delete({ where: { id } });
    return { success: true };
  }
}
