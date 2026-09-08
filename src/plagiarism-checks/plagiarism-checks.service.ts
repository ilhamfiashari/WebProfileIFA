import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { writeFileSync } from 'fs';
import { assertMatchingSignature } from '../common/upload-safety';
import { PrismaService } from '../prisma/prisma.service';
import { ThesisNotificationMailer } from '../thesis-students/thesis-notification-mailer';
import { ThesisStudentsService } from '../thesis-students/thesis-students.service';
import { ReviewThesisProgressDto } from '../thesis-students/dto/review-thesis-progress.dto';
import { CreatePlagiarismCheckDto } from './dto/create-plagiarism-check.dto';
import {
  ensurePlagiarismCheckUploadDir,
  plagiarismCheckFilePath,
} from './plagiarism-check-storage';

@Injectable()
export class PlagiarismChecksService {
  constructor(
    private prisma: PrismaService,
    private thesisStudents: ThesisStudentsService,
    private mailer: ThesisNotificationMailer,
  ) {}

  async getMine(email: string) {
    const student = await this.thesisStudents.findByEmail(email);
    return this.prisma.plagiarismCheckRequest.findUnique({
      where: { thesisStudentId: student.id },
    });
  }

  async submit(
    dto: CreatePlagiarismCheckDto,
    file: Express.Multer.File | undefined,
  ) {
    const student = await this.thesisStudents.findByEmail(dto.email);

    const existing = await this.prisma.plagiarismCheckRequest.findUnique({
      where: { thesisStudentId: student.id },
    });
    if (existing?.status === 'Disetujui') {
      throw new BadRequestException(
        'Pengajuan cek plagiarisme kamu sudah disetujui dosen. Hubungi dosen pembimbing jika perlu perubahan.',
      );
    }

    // A revision (existing already has a stored BAP) may resubmit with just
    // an updated Drive link/exam date and keep the file it already has —
    // only a first-time submission must include one.
    if (!file && !existing) {
      throw new BadRequestException('Dokumen BAP Sidang Akhir wajib diunggah.');
    }
    if (file) {
      if (file.mimetype !== 'application/pdf') {
        throw new BadRequestException('Dokumen BAP harus berupa PDF.');
      }
      // The declared mimetype above is client-supplied; this checks the
      // bytes themselves match it before anything is written to disk.
      assertMatchingSignature(file, 'Isi file tidak cocok dengan tipe PDF.');
    }

    const data = {
      driveFolderLink: dto.driveFolderLink.trim(),
      examDate: new Date(`${dto.examDate}T00:00:00.000Z`),
      bapDocumentName: file ? file.originalname : existing!.bapDocumentName,
      // Every (re)submission goes back to Menunggu so the dosen reviews the
      // newly uploaded document rather than an old verdict.
      status: 'Menunggu',
      dosenNotes: null,
      reviewedAt: null,
    };

    const request = existing
      ? await this.prisma.plagiarismCheckRequest.update({
          where: { id: existing.id },
          data,
        })
      : await this.prisma.plagiarismCheckRequest.create({
          data: { thesisStudentId: student.id, ...data },
        });

    if (file) {
      ensurePlagiarismCheckUploadDir();
      writeFileSync(plagiarismCheckFilePath(request.id), file.buffer);
    }

    void this.mailer
      .notifyAdminNewPlagiarismCheck({
        nim: student.nim,
        name: student.name || student.nim,
        email: student.email!,
        driveFolderLink: data.driveFolderLink,
        examDate: dto.examDate,
      })
      .catch(() => {});

    return request;
  }

  /** Ownership-scoped: routes through getMine(email), which is keyed by the
   * session's own thesisStudentId — there's no id parameter a student could
   * substitute to reach someone else's document. */
  async getOwnFileForDownload(email: string) {
    const request = await this.getMine(email);
    if (!request) {
      throw new NotFoundException('Belum ada pengajuan cek plagiarisme.');
    }
    return request;
  }

  listAll() {
    return this.prisma.plagiarismCheckRequest.findMany({
      include: {
        thesisStudent: { select: { nim: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async review(id: string, dto: ReviewThesisProgressDto) {
    const existing = await this.prisma.plagiarismCheckRequest.findUnique({
      where: { id },
      include: { thesisStudent: true },
    });
    if (!existing) {
      throw new NotFoundException(
        `Pengajuan cek plagiarisme "${id}" tidak ditemukan`,
      );
    }

    const updated = await this.prisma.plagiarismCheckRequest.update({
      where: { id },
      data: {
        status: dto.status,
        dosenNotes:
          dto.dosenNotes === undefined
            ? undefined
            : dto.dosenNotes.trim() || null,
        reviewedAt: new Date(),
      },
    });

    if (existing.thesisStudent.email) {
      void this.mailer
        .notifyStudentPlagiarismReviewed({
          to: existing.thesisStudent.email,
          studentName:
            existing.thesisStudent.name || existing.thesisStudent.nim,
          status: updated.status,
          dosenNotes: updated.dosenNotes,
        })
        .catch(() => {});
    }

    return updated;
  }

  async getFileForAdmin(id: string) {
    const request = await this.prisma.plagiarismCheckRequest.findUnique({
      where: { id },
    });
    if (!request) {
      throw new NotFoundException(
        `Pengajuan cek plagiarisme "${id}" tidak ditemukan`,
      );
    }
    return request;
  }
}
