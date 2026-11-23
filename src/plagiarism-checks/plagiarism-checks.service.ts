import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';
import { copyFileSync, existsSync, writeFileSync } from 'fs';
import { assertMatchingSignature } from '../common/upload-safety';
import { PrismaService } from '../prisma/prisma.service';
import { ThesisNotificationMailer } from '../thesis-students/thesis-notification-mailer';
import { ThesisStudentsService } from '../thesis-students/thesis-students.service';
import { CreatePlagiarismCheckDto } from './dto/create-plagiarism-check.dto';
import { ReviewPlagiarismCheckDto } from './dto/review-plagiarism-check.dto';
import {
  ensurePlagiarismCheckUploadDir,
  plagiarismCheckFilePath,
} from './plagiarism-check-storage';
import {
  TurnitinCertificatePdfService,
  type TurnitinCertificateSnapshot,
} from './turnitin-certificate-pdf.service';

function hashVerificationCode(code: string) {
  return createHash('sha256').update(code).digest('hex');
}

function verificationEncryptionKey() {
  const secret =
    process.env.TURNITIN_QR_ENCRYPTION_KEY ||
    process.env.LOGBOOK_QR_ENCRYPTION_KEY ||
    process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      'TURNITIN_QR_ENCRYPTION_KEY, LOGBOOK_QR_ENCRYPTION_KEY, atau JWT_SECRET harus diatur.',
    );
  }
  return createHash('sha256').update(secret).digest();
}

function encryptVerificationCode(code: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', verificationEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(code, 'utf8'),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(
    'base64url',
  );
}

function decryptVerificationCode(value: string) {
  const packed = Buffer.from(value, 'base64url');
  if (packed.length <= 28) throw new Error('Invalid verification cipher');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    verificationEncryptionKey(),
    packed.subarray(0, 12),
    { authTagLength: 16 },
  );
  decipher.setAuthTag(packed.subarray(12, 28));
  return Buffer.concat([
    decipher.update(packed.subarray(28)),
    decipher.final(),
  ]).toString('utf8');
}

function parseCertificateSnapshot(value: string): TurnitinCertificateSnapshot {
  try {
    return JSON.parse(value) as TurnitinCertificateSnapshot;
  } catch {
    throw new NotFoundException('Data surat Turnitin tidak valid.');
  }
}

function signerName(reviewer: string) {
  const configured = process.env.TURNITIN_SIGNER_NAME?.trim();
  if (configured) return configured;
  const normalized = reviewer?.trim();
  // The starter template already names this signatory. A generic admin login
  // is an account name, not a legal signer name, so preserve the template's
  // signer until deployment config explicitly supplies one.
  if (normalized && normalized.toLowerCase() !== 'admin') return normalized;
  return 'Ilham Firman Ashari, S.Kom., M.T';
}

@Injectable()
export class PlagiarismChecksService {
  constructor(
    private prisma: PrismaService,
    private thesisStudents: ThesisStudentsService,
    private mailer: ThesisNotificationMailer,
    private certificatePdf?: TurnitinCertificatePdfService,
  ) {}

  /** The latest submission only — every existing caller (the dashboard
   * stat card, the form's lock/revision state) was built around there
   * being one record, and that's still true of "the current one" even
   * now that past ones are kept. See getHistory() for the full list. */
  async getMine(email: string) {
    const student = await this.thesisStudents.findByEmail(email);
    return this.prisma.plagiarismCheckRequest.findFirst({
      where: { thesisStudentId: student.id },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getHistory(email: string) {
    const student = await this.thesisStudents.findByEmail(email);
    return this.prisma.plagiarismCheckRequest.findMany({
      where: { thesisStudentId: student.id },
      orderBy: { createdAt: 'desc' },
    });
  }

  async submit(
    dto: CreatePlagiarismCheckDto,
    file: Express.Multer.File | undefined,
  ) {
    const student = await this.thesisStudents.findByEmail(dto.email);

    const latest = await this.prisma.plagiarismCheckRequest.findFirst({
      where: { thesisStudentId: student.id },
      orderBy: { createdAt: 'desc' },
    });
    if (latest?.status === 'Disetujui') {
      throw new BadRequestException(
        'Pengajuan cek plagiarisme kamu sudah disetujui dosen. Hubungi dosen pembimbing jika perlu perubahan.',
      );
    }

    // A revision (there's already a stored BAP) may resubmit with just an
    // updated Drive link/exam date and keep the file it already has — only
    // a first-time submission must include one.
    if (!file && !latest) {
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
      bapDocumentName: file ? file.originalname : latest!.bapDocumentName,
      // Every (re)submission goes back to Menunggu so the dosen reviews the
      // newly uploaded document rather than an old verdict.
      status: 'Menunggu',
      dosenNotes: null,
      reviewedAt: null,
    };

    // While the latest submission is still awaiting its first review,
    // resubmitting just edits it in place — nothing worth keeping a
    // snapshot of has happened yet. Once it's come back "Perlu Revisi",
    // resubmitting starts a genuinely new history entry instead, so the
    // rejected attempt stays visible in Riwayat rather than being
    // overwritten by the fix.
    const startsNewEntry = !latest || latest.status === 'Perlu Revisi';

    const request = startsNewEntry
      ? await this.prisma.plagiarismCheckRequest.create({
          data: { thesisStudentId: student.id, ...data },
        })
      : await this.prisma.plagiarismCheckRequest.update({
          where: { id: latest.id },
          data,
        });

    if (file) {
      ensurePlagiarismCheckUploadDir();
      writeFileSync(plagiarismCheckFilePath(request.id), file.buffer);
    } else if (startsNewEntry && latest) {
      // Reusing the previous submission's BAP across a brand-new row id —
      // each history entry needs its own file on disk to stay independently
      // downloadable, so the bytes are copied forward rather than shared.
      ensurePlagiarismCheckUploadDir();
      const previousPath = plagiarismCheckFilePath(latest.id);
      if (existsSync(previousPath)) {
        copyFileSync(previousPath, plagiarismCheckFilePath(request.id));
      }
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

  /** Same ownership scoping as getOwnFileForDownload, but for one specific
   * history row rather than always "the latest" — a student can look back
   * at any of their own past submissions' BAP files, never someone else's.
   * A row that exists but belongs to another student 404s the same way a
   * row that doesn't exist at all does, so neither case leaks which one. */
  async getFileForStudent(email: string, id: string) {
    const student = await this.thesisStudents.findByEmail(email);
    const request = await this.prisma.plagiarismCheckRequest.findUnique({
      where: { id },
    });
    if (!request || request.thesisStudentId !== student.id) {
      throw new NotFoundException('Pengajuan cek plagiarisme tidak ditemukan.');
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

  async review(
    id: string,
    dto: ReviewPlagiarismCheckDto,
    reviewer = 'Pembimbing Utama',
  ) {
    const existing = await this.prisma.plagiarismCheckRequest.findUnique({
      where: { id },
      include: { thesisStudent: true },
    });
    if (!existing) {
      throw new NotFoundException(
        `Pengajuan cek plagiarisme "${id}" tidak ditemukan`,
      );
    }

    const now = new Date();
    // Existing reviews remain backwards compatible. A certificate is issued
    // only once the reviewer supplies an explicit 0–100 similarity score.
    const certificateReady =
      dto.status !== 'Menunggu' && dto.similarityPercent !== undefined;
    const verificationCode = certificateReady
      ? randomBytes(24).toString('base64url')
      : null;
    const snapshot: TurnitinCertificateSnapshot | null = !certificateReady
      ? null
      : {
          student: {
            name:
              existing.thesisStudent.name?.trim() || existing.thesisStudent.nim,
            nim: existing.thesisStudent.nim,
            thesisTitle: existing.thesisStudent.thesisTitle?.trim() || '-',
          },
          examDate: existing.examDate.toISOString(),
          similarityPercent: dto.similarityPercent!,
          status: dto.status as 'Disetujui' | 'Perlu Revisi',
          dosenNotes: dto.dosenNotes?.trim() || null,
          reviewedAt: now.toISOString(),
          reviewer: signerName(reviewer),
        };
    const updated = await this.prisma.plagiarismCheckRequest.update({
      where: { id },
      data: {
        status: dto.status,
        similarityPercent:
          dto.status === 'Menunggu' ? null : dto.similarityPercent,
        dosenNotes:
          dto.dosenNotes === undefined
            ? undefined
            : dto.dosenNotes.trim() || null,
        reviewedAt: dto.status === 'Menunggu' ? null : now,
        certificateSnapshot: snapshot ? JSON.stringify(snapshot) : null,
        verificationCodeHash: verificationCode
          ? hashVerificationCode(verificationCode)
          : null,
        verificationCodeCipher: verificationCode
          ? encryptVerificationCode(verificationCode)
          : null,
        certificateIssuedAt: snapshot ? now : null,
        certificateIssuedBy: snapshot ? snapshot.reviewer : null,
      },
    });

    if (
      existing.thesisStudent.email &&
      existing.thesisStudent.notifyEmailEnabled
    ) {
      void this.mailer
        .notifyStudentPlagiarismReviewed({
          to: existing.thesisStudent.email,
          locale: existing.thesisStudent.locale,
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

  private verificationUrl(code: string) {
    const configuredOrigin =
      process.env.PUBLIC_APP_URL?.trim() ||
      process.env.FRONTEND_URL?.trim() ||
      (process.env.NODE_ENV === 'production'
        ? 'https://ilhamfirmanashari.my.id'
        : 'http://localhost:3001');
    try {
      const url = new URL(configuredOrigin);
      if (process.env.NODE_ENV === 'production' && url.protocol !== 'https:') {
        throw new Error('Production verification must use HTTPS.');
      }
      return `${url.origin}/validasi-turnitin/${encodeURIComponent(code)}`;
    } catch {
      throw new BadRequestException(
        'PUBLIC_APP_URL atau FRONTEND_URL untuk QR Turnitin tidak valid.',
      );
    }
  }

  async getCertificateForStudent(email: string, id: string) {
    const request = await this.prisma.plagiarismCheckRequest.findFirst({
      where: { id, thesisStudent: { email: email.trim().toLowerCase() } },
    });
    if (!request) {
      throw new NotFoundException('Surat Turnitin tidak ditemukan.');
    }
    return this.renderCertificate(request);
  }

  async getCertificateForAdmin(id: string) {
    const request = await this.prisma.plagiarismCheckRequest.findUnique({
      where: { id },
    });
    if (!request) {
      throw new NotFoundException('Surat Turnitin tidak ditemukan.');
    }
    return this.renderCertificate(request);
  }

  private async renderCertificate(request: {
    status: string;
    certificateSnapshot: string | null;
    verificationCodeCipher: string | null;
  }) {
    if (
      request.status === 'Menunggu' ||
      !request.certificateSnapshot ||
      !request.verificationCodeCipher
    ) {
      throw new BadRequestException(
        'Surat PDF tersedia setelah hasil Turnitin direview.',
      );
    }
    try {
      const code = decryptVerificationCode(request.verificationCodeCipher);
      if (!this.certificatePdf) {
        throw new Error('Certificate PDF service is unavailable');
      }
      return this.certificatePdf.render(
        parseCertificateSnapshot(request.certificateSnapshot),
        this.verificationUrl(code),
      );
    } catch {
      throw new BadRequestException('Surat Turnitin tidak dapat diverifikasi.');
    }
  }

  async verifyCertificate(code: string) {
    if (!/^[A-Za-z0-9_-]{24,64}$/.test(code)) {
      throw new NotFoundException('Kode verifikasi tidak valid.');
    }
    const request = await this.prisma.plagiarismCheckRequest.findUnique({
      where: { verificationCodeHash: hashVerificationCode(code) },
    });
    if (!request?.certificateSnapshot || request.status === 'Menunggu') {
      throw new NotFoundException(
        'Surat tidak ditemukan atau belum divalidasi.',
      );
    }
    const snapshot = parseCertificateSnapshot(request.certificateSnapshot);
    return {
      valid: true,
      issuedAt: request.certificateIssuedAt,
      student: snapshot.student,
      similarityPercent: snapshot.similarityPercent,
      status: snapshot.status,
      reviewedAt: snapshot.reviewedAt,
    };
  }
}
