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
import { CreateThesisLogbookDto } from './dto/create-thesis-logbook.dto';
import { ReviewThesisLogbookDto } from './dto/review-thesis-logbook.dto';
import {
  type LogbookSnapshot,
  ThesisLogbookPdfService,
} from './thesis-logbook-pdf.service';

const MINIMUM_SESSIONS = 2;
// The card's "Kegiatan" column comes from each session's notes; a note this
// short can't say what was actually discussed in a validated record.
const MINIMUM_NOTE_LENGTH = 20;

type EligibilityInput = {
  thesisTitle: string | null;
  notes: (string | null)[];
  pending: boolean;
};

/** Why a logbook can't be submitted yet, in the order a student fixes them —
 * shared by the submit check and the status the student page shows. */
export function logbookBlockers({
  thesisTitle,
  notes,
  pending,
}: EligibilityInput): string[] {
  const blockers: string[] = [];
  if (notes.length < MINIMUM_SESSIONS) {
    blockers.push(
      `Logbook dapat diajukan setelah minimal ${MINIMUM_SESSIONS} riwayat bimbingan tercatat.`,
    );
  }
  if (!thesisTitle?.trim()) {
    blockers.push('Lengkapi judul tugas akhir pada profil terlebih dahulu.');
  }
  const short = notes.filter(
    (note) => (note?.trim().length ?? 0) < MINIMUM_NOTE_LENGTH,
  ).length;
  if (short > 0) {
    blockers.push(
      `Lengkapi catatan kegiatan (minimal ${MINIMUM_NOTE_LENGTH} karakter) pada ${short} riwayat bimbingan.`,
    );
  }
  if (pending) {
    blockers.push('Masih ada pengajuan logbook yang menunggu validasi admin.');
  }
  return blockers;
}

function hashVerificationCode(code: string) {
  return createHash('sha256').update(code).digest('hex');
}

function verificationEncryptionKey() {
  // JWT_SECRET is already mandatory for this application. A separate key can
  // be rotated independently in deployments that require that separation.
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

function parseSnapshot(raw: string): LogbookSnapshot {
  try {
    return JSON.parse(raw) as LogbookSnapshot;
  } catch {
    throw new NotFoundException('Snapshot logbook tidak valid.');
  }
}

@Injectable()
export class ThesisLogbooksService {
  constructor(
    private prisma: PrismaService,
    private pdf: ThesisLogbookPdfService,
  ) {}

  private async buildSnapshot(
    thesisStudentId: string,
  ): Promise<LogbookSnapshot> {
    const student = await this.prisma.thesisStudent.findUnique({
      where: { id: thesisStudentId },
      include: {
        progressEntries: {
          // A session the dosen cancelled is not part of the control card.
          where: { cancelledAt: null },
          orderBy: { date: 'asc' },
          include: { documents: { select: { category: true } } },
        },
      },
    });
    if (!student) throw new NotFoundException('Mahasiswa tidak ditemukan.');
    const [blocker] = logbookBlockers({
      thesisTitle: student.thesisTitle,
      notes: student.progressEntries.map((entry) => entry.notes),
      pending: false,
    });
    if (blocker) throw new BadRequestException(blocker);
    return {
      student: {
        name: student.name?.trim() || student.nim,
        nim: student.nim,
        thesisTitle: student.thesisTitle?.trim() || '-',
      },
      sessions: student.progressEntries.map((entry) => ({
        date: entry.date.toISOString(),
        activity:
          [entry.documents[0]?.category, entry.notes]
            .filter(Boolean)
            .join(' — ') || 'Bimbingan tugas akhir',
      })),
    };
  }

  private serialize(row: {
    id: string;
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
  }) {
    const snapshot = parseSnapshot(row.snapshot);
    return {
      id: row.id,
      status: row.status,
      submissionNote: row.submissionNote,
      reviewNote: row.reviewNote,
      reviewedBy: row.reviewedBy,
      submittedAt: row.submittedAt,
      reviewedAt: row.reviewedAt,
      approvedAt: row.approvedAt,
      snapshotHash: row.snapshotHash,
      sessionCount: snapshot.sessions.length,
      student: row.thesisStudent ?? snapshot.student,
      snapshot,
    };
  }

  async mine(email: string) {
    const student = await this.prisma.thesisStudent.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true, thesisTitle: true },
    });
    if (!student)
      throw new NotFoundException('Mahasiswa bimbingan tidak ditemukan.');
    const [entries, logbooks] = await Promise.all([
      this.prisma.thesisProgress.findMany({
        where: { thesisStudentId: student.id, cancelledAt: null },
        select: { notes: true },
      }),
      this.prisma.thesisLogbook.findMany({
        where: { thesisStudentId: student.id },
        orderBy: { submittedAt: 'desc' },
      }),
    ]);
    const blockers = logbookBlockers({
      thesisTitle: student.thesisTitle,
      notes: entries.map((entry) => entry.notes),
      pending: logbooks.some((item) => item.status === 'Menunggu'),
    });
    return {
      minimumSessions: MINIMUM_SESSIONS,
      minimumNoteLength: MINIMUM_NOTE_LENGTH,
      progressCount: entries.length,
      canSubmit: blockers.length === 0,
      blockers,
      logbooks: logbooks.map((item) => this.serialize(item)),
    };
  }

  async submit(email: string, dto: CreateThesisLogbookDto) {
    const student = await this.prisma.thesisStudent.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true },
    });
    if (!student)
      throw new NotFoundException('Mahasiswa bimbingan tidak ditemukan.');
    const pending = await this.prisma.thesisLogbook.findFirst({
      where: { thesisStudentId: student.id, status: 'Menunggu' },
      select: { id: true },
    });
    if (pending) {
      throw new ConflictException(
        'Masih ada pengajuan logbook yang menunggu validasi admin.',
      );
    }
    const snapshot = await this.buildSnapshot(student.id);
    const snapshotText = JSON.stringify(snapshot);
    // Opaque, high-entropy capability in the QR. We persist only its hash.
    const verificationCode = randomBytes(24).toString('base64url');
    const row = await this.prisma.thesisLogbook.create({
      data: {
        thesisStudentId: student.id,
        submissionNote: dto.submissionNote?.trim() || null,
        snapshot: snapshotText,
        snapshotHash: ThesisLogbookPdfService.snapshotHash(snapshot),
        verificationCodeHash: hashVerificationCode(verificationCode),
        verificationCodeCipher: encryptVerificationCode(verificationCode),
      },
    });
    return this.serialize(row);
  }

  async listForAdmin(status?: string) {
    const allowed = new Set(['Menunggu', 'Disetujui', 'Perlu Revisi']);
    const rows = await this.prisma.thesisLogbook.findMany({
      where: status && allowed.has(status) ? { status } : undefined,
      include: { thesisStudent: { select: { name: true, nim: true } } },
      orderBy: { submittedAt: 'desc' },
    });
    return rows.map((row) => this.serialize(row));
  }

  async review(id: string, dto: ReviewThesisLogbookDto, reviewer: string) {
    const row = await this.prisma.thesisLogbook.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Pengajuan logbook tidak ditemukan.');
    if (row.status !== 'Menunggu') {
      throw new BadRequestException(
        'Pengajuan logbook ini sudah divalidasi dan tidak dapat diubah lagi.',
      );
    }
    if (dto.status === 'Perlu Revisi' && !dto.reviewNote?.trim()) {
      throw new BadRequestException('Catatan revisi wajib diisi.');
    }
    const now = new Date();
    const updated = await this.prisma.thesisLogbook.update({
      where: { id },
      data: {
        status: dto.status,
        reviewNote: dto.reviewNote?.trim() || null,
        reviewedBy: reviewer,
        reviewedAt: now,
        approvedAt: dto.status === 'Disetujui' ? now : null,
      },
      include: { thesisStudent: { select: { name: true, nim: true } } },
    });
    return this.serialize(updated);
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
        'PUBLIC_APP_URL atau FRONTEND_URL untuk QR logbook tidak valid.',
      );
    }
    return `${origin}/validasi-logbook/${encodeURIComponent(code)}`;
  }

  async getOwnPdf(id: string, email: string) {
    const row = await this.prisma.thesisLogbook.findFirst({
      where: { id, thesisStudent: { email: email.trim().toLowerCase() } },
    });
    if (!row) throw new NotFoundException('Logbook tidak ditemukan.');
    return this.renderApproved(row);
  }

  async getAdminPdf(id: string) {
    const row = await this.prisma.thesisLogbook.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Logbook tidak ditemukan.');
    return this.renderApproved(row);
  }

  private async renderApproved(row: {
    status: string;
    snapshot: string;
    verificationCodeCipher: string;
  }) {
    if (row.status !== 'Disetujui') {
      throw new BadRequestException(
        'PDF hanya tersedia setelah logbook disetujui admin.',
      );
    }
    try {
      const code = decryptVerificationCode(row.verificationCodeCipher);
      return this.pdf.render(
        parseSnapshot(row.snapshot),
        this.verificationUrl(code),
      );
    } catch {
      throw new BadRequestException('PDF logbook tidak dapat diverifikasi.');
    }
  }

  async verify(code: string) {
    if (!/^[A-Za-z0-9_-]{24,64}$/.test(code)) {
      throw new NotFoundException('Kode verifikasi tidak valid.');
    }
    const row = await this.prisma.thesisLogbook.findUnique({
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
      student: snapshot.student,
      sessionCount: snapshot.sessions.length,
      snapshotHash: row.snapshotHash,
    };
  }
}
