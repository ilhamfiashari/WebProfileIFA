import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ThesisStudentsService } from './thesis-students.service';
import { ThesisNotificationMailer } from './thesis-notification-mailer';
import { CreateThesisApprovalLetterDto } from './dto/create-thesis-approval-letter.dto';
import { ReviewThesisApprovalLetterDto } from './dto/review-thesis-approval-letter.dto';
import {
  type ApprovalLetterSnapshot,
  type ApprovalLetterType,
  ThesisApprovalLetterPdfService,
} from './thesis-approval-letter-pdf.service';

// Requesting a proposal seminar needs some recorded supervision first; the
// final exam letter instead gates on the proposal seminar already being
// done — both are real fields already tracked on ThesisStudent/ThesisProgress.
const MINIMUM_SESSIONS_FOR_PROPOSAL = 2;

type EligibilityInput = {
  type: ApprovalLetterType;
  thesisTitle: string | null;
  proposalSeminarDone: boolean;
  sessionCount: number;
  hasSignature: boolean;
};

export function approvalLetterBlockers({
  type,
  thesisTitle,
  proposalSeminarDone,
  sessionCount,
  hasSignature,
}: EligibilityInput): string[] {
  const blockers: string[] = [];
  if (!thesisTitle?.trim()) {
    blockers.push('Lengkapi judul tugas akhir pada profil terlebih dahulu.');
  }
  if (!hasSignature) {
    blockers.push(
      'Unggah atau gambar tanda tangan terlebih dahulu di halaman Profil.',
    );
  }
  if (type === 'proposal') {
    if (sessionCount < MINIMUM_SESSIONS_FOR_PROPOSAL) {
      blockers.push(
        `Minimal ${MINIMUM_SESSIONS_FOR_PROPOSAL} riwayat bimbingan tercatat sebelum mengajukan surat persetujuan proposal.`,
      );
    }
  } else if (!proposalSeminarDone) {
    blockers.push(
      'Seminar proposal harus selesai sebelum mengajukan surat persetujuan sidang akhir.',
    );
  }
  return blockers;
}

function hashVerificationCode(code: string) {
  return createHash('sha256').update(code).digest('hex');
}

function verificationEncryptionKey() {
  const secret =
    process.env.LOGBOOK_QR_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!secret)
    throw new Error('LOGBOOK_QR_ENCRYPTION_KEY or JWT_SECRET must be set');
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

function parseSnapshot(raw: string): ApprovalLetterSnapshot {
  try {
    return JSON.parse(raw) as ApprovalLetterSnapshot;
  } catch {
    throw new NotFoundException('Snapshot surat persetujuan tidak valid.');
  }
}

type ApprovalLetterRow = {
  id: string;
  type: string;
  status: string;
  submissionNote: string | null;
  reviewNote: string | null;
  reviewedBy: string | null;
  submittedAt: Date;
  reviewedAt: Date | null;
  approvedAt: Date | null;
  snapshot: string;
  snapshotHash: string;
  thesisStudent?: { name: string | null; nim: string };
};

@Injectable()
export class ThesisApprovalLettersService {
  constructor(
    private prisma: PrismaService,
    private pdf: ThesisApprovalLetterPdfService,
    private students: ThesisStudentsService,
    private mailer: ThesisNotificationMailer,
  ) {}

  private async findEligibleStudent(email: string, type: ApprovalLetterType) {
    const student = await this.prisma.thesisStudent.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: {
        progressEntries: { where: { cancelledAt: null }, select: { id: true } },
      },
    });
    if (!student)
      throw new NotFoundException('Mahasiswa bimbingan tidak ditemukan.');
    const blockers = approvalLetterBlockers({
      type,
      thesisTitle: student.thesisTitle,
      proposalSeminarDone: student.proposalSeminarDone,
      sessionCount: student.progressEntries.length,
      hasSignature: Boolean(student.signatureFileName),
    });
    if (blockers.length > 0) throw new BadRequestException(blockers[0]);
    return student;
  }

  private buildSnapshot(
    student: { name: string | null; nim: string; thesisTitle: string | null },
    type: ApprovalLetterType,
  ): ApprovalLetterSnapshot {
    return {
      student: {
        name: student.name?.trim() || student.nim,
        nim: student.nim,
        thesisTitle: student.thesisTitle?.trim() || '-',
      },
      type,
      issuedDate: new Date().toISOString(),
    };
  }

  private serialize(row: ApprovalLetterRow) {
    const snapshot = parseSnapshot(row.snapshot);
    return {
      id: row.id,
      type: row.type,
      status: row.status,
      submissionNote: row.submissionNote,
      reviewNote: row.reviewNote,
      reviewedBy: row.reviewedBy,
      submittedAt: row.submittedAt,
      reviewedAt: row.reviewedAt,
      approvedAt: row.approvedAt,
      snapshotHash: row.snapshotHash,
      student: row.thesisStudent ?? snapshot.student,
      snapshot,
    };
  }

  async mine(email: string) {
    const student = await this.prisma.thesisStudent.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: {
        progressEntries: { where: { cancelledAt: null }, select: { id: true } },
      },
    });
    if (!student)
      throw new NotFoundException('Mahasiswa bimbingan tidak ditemukan.');
    const letters = await this.prisma.thesisApprovalLetter.findMany({
      where: { thesisStudentId: student.id },
      orderBy: { submittedAt: 'desc' },
    });
    const eligibility: Record<
      ApprovalLetterType,
      { canIssue: boolean; blockers: string[] }
    > = {
      proposal: { canIssue: false, blockers: [] },
      sidang: { canIssue: false, blockers: [] },
    };
    for (const type of ['proposal', 'sidang'] as ApprovalLetterType[]) {
      const blockers = approvalLetterBlockers({
        type,
        thesisTitle: student.thesisTitle,
        proposalSeminarDone: student.proposalSeminarDone,
        sessionCount: student.progressEntries.length,
        hasSignature: Boolean(student.signatureFileName),
      });
      const pending = letters.some(
        (item) => item.type === type && item.status === 'Menunggu',
      );
      if (pending) {
        blockers.push(
          'Masih ada pengajuan surat persetujuan jenis ini yang menunggu validasi dosen.',
        );
      }
      eligibility[type] = { canIssue: blockers.length === 0, blockers };
    }
    return {
      eligibility,
      letters: letters.map((row) => this.serialize(row)),
    };
  }

  /** Renders a live, unsaved preview for the wizard's live preview panel —
   * same data and template as the final PDF, but watermarked and without a
   * verification code, since nothing is persisted (or validated) yet. Takes
   * a bare `type` (not the create DTO): this is a GET, read-only query
   * string value, not a validated request body. */
  async preview(email: string, type: string) {
    if (type !== 'proposal' && type !== 'sidang') {
      throw new BadRequestException('Jenis surat tidak valid.');
    }
    const student = await this.findEligibleStudent(email, type);
    const snapshot = this.buildSnapshot(student, type);
    const signature = this.students.readSignatureFile(
      student.id,
      student.signatureFileName,
    );
    return this.pdf.render(snapshot, null, signature);
  }

  private verificationUrl(code: string) {
    const configuredOrigin =
      process.env.PUBLIC_APP_URL?.trim() ||
      process.env.FRONTEND_URL?.trim() ||
      (process.env.NODE_ENV === 'production'
        ? 'https://ilhamfirmanashari.my.id'
        : 'http://localhost:3001');
    let origin: string;
    try {
      const url = new URL(configuredOrigin);
      if (process.env.NODE_ENV === 'production' && url.protocol !== 'https:') {
        throw new Error('Production QR verification must use HTTPS.');
      }
      origin = url.origin;
    } catch {
      throw new BadRequestException(
        'PUBLIC_APP_URL atau FRONTEND_URL untuk QR surat persetujuan tidak valid.',
      );
    }
    return `${origin}/validasi-persetujuan/${encodeURIComponent(code)}`;
  }

  /** Submits the request for the dosen's review — mirrors
   * ThesisLogbooksService.submit(): nothing is issued yet, only a "Menunggu"
   * record with a verification code that only becomes resolvable once
   * approved (the PDF/QR are rendered on demand from the frozen snapshot). */
  async submit(email: string, dto: CreateThesisApprovalLetterDto) {
    const student = await this.findEligibleStudent(email, dto.type);
    // The most recent letter of this type decides whether a new one may be
    // submitted: "Menunggu" is already in the dosen's queue, "Disetujui"
    // already has a valid signed document — only "Perlu Revisi" (or no
    // letter yet) leaves room for a new submission.
    const latest = await this.prisma.thesisApprovalLetter.findFirst({
      where: { thesisStudentId: student.id, type: dto.type },
      orderBy: { submittedAt: 'desc' },
      select: { status: true },
    });
    if (latest?.status === 'Menunggu') {
      throw new ConflictException(
        'Masih ada pengajuan surat persetujuan jenis ini yang menunggu validasi dosen.',
      );
    }
    if (latest?.status === 'Disetujui') {
      throw new ConflictException(
        'Surat persetujuan jenis ini sudah disetujui dosen pembimbing.',
      );
    }
    const snapshot = this.buildSnapshot(student, dto.type);
    const verificationCode = randomBytes(24).toString('base64url');
    const row = await this.prisma.thesisApprovalLetter.create({
      data: {
        thesisStudentId: student.id,
        type: dto.type,
        submissionNote: dto.submissionNote?.trim() || null,
        snapshot: JSON.stringify(snapshot),
        snapshotHash: ThesisApprovalLetterPdfService.snapshotHash(snapshot),
        verificationCodeHash: hashVerificationCode(verificationCode),
        verificationCodeCipher: encryptVerificationCode(verificationCode),
      },
    });

    void this.mailer
      .notifyAdminNewApprovalLetter({
        nim: student.nim,
        name: student.name || student.nim,
        type: dto.type,
        submissionNote: dto.submissionNote?.trim() || null,
      })
      .catch(() => {});

    return this.serialize(row);
  }

  async listForAdmin(status?: string) {
    const allowed = new Set(['Menunggu', 'Disetujui', 'Perlu Revisi']);
    const rows = await this.prisma.thesisApprovalLetter.findMany({
      where: status && allowed.has(status) ? { status } : undefined,
      include: { thesisStudent: { select: { name: true, nim: true } } },
      orderBy: { submittedAt: 'desc' },
    });
    return rows.map((row) => this.serialize(row));
  }

  async review(
    id: string,
    dto: ReviewThesisApprovalLetterDto,
    reviewer: string,
  ) {
    const row = await this.prisma.thesisApprovalLetter.findUnique({
      where: { id },
    });
    if (!row)
      throw new NotFoundException(
        'Pengajuan surat persetujuan tidak ditemukan.',
      );
    if (row.status !== 'Menunggu') {
      throw new BadRequestException(
        'Pengajuan ini sudah divalidasi dan tidak dapat diubah lagi.',
      );
    }
    if (dto.status === 'Perlu Revisi' && !dto.reviewNote?.trim()) {
      throw new BadRequestException('Catatan revisi wajib diisi.');
    }
    const now = new Date();
    const updated = await this.prisma.thesisApprovalLetter.update({
      where: { id },
      data: {
        status: dto.status,
        reviewNote: dto.reviewNote?.trim() || null,
        reviewedBy: reviewer,
        reviewedAt: now,
        approvedAt: dto.status === 'Disetujui' ? now : null,
      },
      include: {
        thesisStudent: {
          select: {
            name: true,
            nim: true,
            email: true,
            locale: true,
            notifyEmailEnabled: true,
          },
        },
      },
    });

    if (
      updated.thesisStudent.email &&
      updated.thesisStudent.notifyEmailEnabled
    ) {
      void this.mailer
        .notifyStudentApprovalLetterReviewed({
          to: updated.thesisStudent.email,
          locale: updated.thesisStudent.locale,
          studentName: updated.thesisStudent.name || updated.thesisStudent.nim,
          type: updated.type as 'proposal' | 'sidang',
          status: updated.status,
          reviewNote: updated.reviewNote,
        })
        .catch(() => {});
    }

    return this.serialize(updated);
  }

  async getOwnPdf(id: string, email: string) {
    const row = await this.prisma.thesisApprovalLetter.findFirst({
      where: { id, thesisStudent: { email: email.trim().toLowerCase() } },
      include: { thesisStudent: { select: { signatureFileName: true } } },
    });
    if (!row) throw new NotFoundException('Surat persetujuan tidak ditemukan.');
    return this.renderApproved(row);
  }

  async getAdminPdf(id: string) {
    const row = await this.prisma.thesisApprovalLetter.findUnique({
      where: { id },
      include: { thesisStudent: { select: { signatureFileName: true } } },
    });
    if (!row) throw new NotFoundException('Surat persetujuan tidak ditemukan.');
    return this.renderApproved(row);
  }

  private async renderApproved(row: {
    status: string;
    snapshot: string;
    thesisStudentId: string;
    verificationCodeCipher: string;
    thesisStudent: { signatureFileName: string | null };
  }) {
    if (row.status !== 'Disetujui') {
      throw new BadRequestException(
        'PDF hanya tersedia setelah surat disetujui oleh dosen pembimbing.',
      );
    }
    try {
      const code = decryptVerificationCode(row.verificationCodeCipher);
      const signature = this.students.readSignatureFile(
        row.thesisStudentId,
        row.thesisStudent.signatureFileName,
      );
      return this.pdf.render(
        parseSnapshot(row.snapshot),
        this.verificationUrl(code),
        signature,
      );
    } catch {
      throw new BadRequestException(
        'PDF surat persetujuan tidak dapat diverifikasi.',
      );
    }
  }

  async verify(code: string) {
    if (!/^[A-Za-z0-9_-]{24,64}$/.test(code)) {
      throw new NotFoundException('Kode verifikasi tidak valid.');
    }
    const row = await this.prisma.thesisApprovalLetter.findUnique({
      where: { verificationCodeHash: hashVerificationCode(code) },
    });
    if (!row || row.status !== 'Disetujui') {
      throw new NotFoundException(
        'Dokumen tidak ditemukan atau belum tervalidasi.',
      );
    }
    const snapshot = parseSnapshot(row.snapshot);
    return {
      valid: true,
      issuedAt: row.approvedAt,
      type: row.type,
      student: snapshot.student,
      snapshotHash: row.snapshotHash,
    };
  }
}
