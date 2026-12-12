import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { extname } from 'path';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import ExcelJS from 'exceljs';
import { flagLoginAnomalies } from '../common/login-anomaly';
import {
  assertMatchingSignature,
  sanitizeUploadFilename,
} from '../common/upload-safety';
import { normalizeXlsxBuffer } from '../common/xlsx-compat';
import { describeUserAgent } from '../user-account/user-agent';
import {
  type Locale,
  categoryLabel,
  feedbackTypeLabel,
  normalizeLocale,
  statusLabel,
} from '../common/i18n';
import type { ThesisStudentRequest } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  activeBlock,
  blockPayload,
  classifyBooking,
  consecutiveMisses,
  decideBlock,
  FILL_DEADLINE_HOURS,
  fillDeadline,
  HOUR_MS,
  parseSessionReminderHours,
} from '../schedule-activities/bimbingan-rules';
import {
  bookingSeatMode,
  effectiveQuotas,
  effectiveQuotasWithExtra,
  isActiveSeat,
  isLiveExtraSeat,
  seatTakenAt,
  type SeatMode,
} from '../schedule-activities/hybrid';
import {
  CreateThesisDocumentDto,
  THESIS_DOCUMENT_CATEGORIES,
} from './dto/create-thesis-document.dto';
import { CreateThesisProgressDto } from './dto/create-thesis-progress.dto';
import {
  CreateThesisStudentDto,
  THESIS_STUDENT_SCHEMES,
} from './dto/create-thesis-student.dto';
import { CreateThesisStudentRequestDto } from './dto/create-thesis-student-request.dto';
import { ReviewThesisProgressDto } from './dto/review-thesis-progress.dto';
import { ReviewThesisDocumentDto } from './dto/review-thesis-document.dto';
import { RejectThesisStudentRequestDto } from './dto/review-thesis-student-request.dto';
import { UpdateMyThesisProfileDto } from './dto/update-my-thesis-profile.dto';
import { UpdateThesisProgressDto } from './dto/update-thesis-progress.dto';
import { UpdateThesisStudentDto } from './dto/update-thesis-student.dto';
import {
  deleteThesisProgressFile,
  ensureThesisProgressUploadDir,
  extensionForProgressMimetype,
  thesisProgressFilePath,
} from './thesis-progress-storage';
import {
  deleteThesisSignatureFile,
  ensureThesisSignatureUploadDir,
  extensionForSignatureMimetype,
  thesisSignatureFilePath,
} from './thesis-signature-storage';
import { ThesisNotificationMailer } from './thesis-notification-mailer';
import { stripEmphasis } from './student-email';
import {
  endOfWibDay,
  isCalendarDate,
  sessionInstant,
} from '../schedule-activities/session-time';
import { formatDateTimeWib } from '../common/i18n';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Notification-bell wording, per language (built server-side from the
 * student's stored preference, like their emails). */
const NOTIFICATION_COPY: Record<
  Locale,
  {
    noActivityTitle: string;
    noActivityMessage: string;
    progressReviewed: string;
    scheduleAvailable: string;
    quota: string;
    bookingCancelled: string;
    fillReminder: string;
    sessionReminder: string;
    registrationApproved: string;
    registrationApprovedMessage: string;
    plagiarismReviewed: string;
    report: string;
    document: string;
    urgentPrefix: string;
    revisionDecided: string;
    approvalLetterReviewed: string;
    suspiciousLogin: string;
    fillDeadline: string;
    fillDeadlineTarget: string;
    hoursLeft: (hours: number) => string;
    blockedTemporary: string;
    blockedPermanent: string;
    blockedPermanentMessage: string;
    blockedUntil: string;
    unblocked: string;
    unblockedMessage: string;
  }
> = {
  id: {
    noActivityTitle: 'Belum ada bimbingan tercatat',
    noActivityMessage:
      'Segera daftarkan jadwal bimbingan dan temui dosen pembimbing.',
    progressReviewed: 'Catatan dosen',
    scheduleAvailable: 'Jadwal bimbingan terbaru tersedia',
    quota: 'kuota',
    bookingCancelled: 'Jadwal bimbingan dibatalkan otomatis',
    fillReminder: 'Isi Riwayat Bimbingan sebelum batas waktu',
    sessionReminder: 'Bimbingan kamu segera dimulai',
    registrationApproved: 'Pendaftaran bimbingan kamu disetujui',
    registrationApprovedMessage:
      'Kamu sekarang bisa mengakses Dashboard Mahasiswa sepenuhnya.',
    plagiarismReviewed: 'Hasil cek plagiarisme',
    report: 'Laporan',
    document: 'Dokumen',
    urgentPrefix: 'Penting',
    revisionDecided: 'Revisi riwayat',
    approvalLetterReviewed: 'Hasil surat persetujuan',
    suspiciousLogin: 'Login baru terdeteksi',
    fillDeadline: 'batas pengisian',
    fillDeadlineTarget: 'Target tenggat isi riwayat',
    hoursLeft: (hours) => `${hours} jam lagi`,
    blockedTemporary: 'Pendaftaran bimbingan diblokir sementara',
    blockedPermanent: 'Pendaftaran bimbingan diblokir',
    blockedPermanentMessage:
      'Dua jadwal berturut-turut dibatalkan otomatis. Hubungi dosen pembimbing untuk membuka blokir.',
    blockedUntil: 'Tidak bisa mendaftar jadwal baru sampai',
    unblocked: 'Blokir pendaftaran bimbingan dibuka',
    unblockedMessage: 'Kamu bisa mendaftar jadwal bimbingan lagi.',
  },
  en: {
    noActivityTitle: 'No supervision sessions recorded yet',
    noActivityMessage: 'Book a supervision slot and meet your supervisor soon.',
    progressReviewed: "Supervisor's notes",
    scheduleAvailable: 'New supervision slots available',
    quota: 'quota',
    bookingCancelled: 'Supervision slot cancelled automatically',
    fillReminder: 'Fill in your Supervision History before the deadline',
    sessionReminder: 'Your supervision session is about to start',
    registrationApproved: 'Your supervision registration was approved',
    registrationApprovedMessage:
      'You can now use the Student Dashboard in full.',
    plagiarismReviewed: 'Plagiarism check result',
    report: 'Report',
    document: 'Document',
    urgentPrefix: 'Urgent',
    revisionDecided: 'History revision',
    approvalLetterReviewed: 'Approval letter result',
    suspiciousLogin: 'New sign-in detected',
    fillDeadline: 'fill in by',
    fillDeadlineTarget: 'History submission target deadline',
    hoursLeft: (hours) => (hours === 1 ? '1 hour left' : `${hours} hours left`),
    blockedTemporary: 'Supervision booking blocked for now',
    blockedPermanent: 'Supervision booking blocked',
    blockedPermanentMessage:
      'Two sessions in a row were cancelled automatically. Contact your supervisor to lift the block.',
    blockedUntil: 'You cannot book new sessions until',
    unblocked: 'Supervision booking block lifted',
    unblockedMessage: 'You can book supervision sessions again.',
  },
};

/** Status set by the dosen when a student's bimbingan is over. */
export const FINISHED_STATUS = 'Selesai';
/** How long a dosen-granted late-fill lasts, counted from the grant. */
export const LATE_FILL_WINDOW_MS = 24 * 60 * 60 * 1000;
/** How long a riwayat the dosen reopened ("Buka edit 24 jam") stays editable,
 * counted from the moment the button is pressed. */
export const REOPEN_EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

/** The dosen's "Buka edit 24 jam" window on a riwayat entry is running. */
export function isReopenOpen(
  progress: { reopenedUntil?: Date | null },
  now = Date.now(),
): boolean {
  return (
    progress.reopenedUntil instanceof Date &&
    progress.reopenedUntil.getTime() > now
  );
}
// "Perlu Follow-up" fires only when ALL three hold: no bimbingan recorded in
// the last 2 months, fewer than 2 bimbingan sessions ever, and progress is
// still at (or below) Bab I — matching what actually needs a lecturer's
// attention rather than flagging anyone merely a bit behind.
const NO_PROGRESS_WINDOW_DAYS = 60;
const NO_PROGRESS_MAX_COUNT = 2;
const NO_PROGRESS_MAX_PERCENT = 20;
const NEW_DOCUMENT_WINDOW_DAYS = 7;
const ANNOUNCEMENT_WINDOW_DAYS = 30;
const SUSPICIOUS_LOGIN_WINDOW_DAYS = 14;
// A student who's had zero bimbingan at all 8 weeks after being
// registered/imported gets a reminder email, repeated every 7 days
// thereafter until they finally submit their first progress entry.
const NO_ACTIVITY_REMINDER_WEEKS = 8;
const NO_ACTIVITY_REMINDER_REPEAT_DAYS = 7;
// A riwayat entry the dosen still hasn't left a note on, this long after the
// student filled it in, gets the dosen a reminder email — once per entry
// (dosenReminderSentAt), not repeated.
const PROGRESS_REVIEW_REMINDER_HOURS = 24;

const CHAPTER_WEIGHT = new Map<string, number>(
  THESIS_DOCUMENT_CATEGORIES.map((category, index) => [
    category,
    (index + 1) * 20,
  ]),
);

// 60% (Bab III approved) means the student has covered enough ground to
// propose; 100% (Bab V approved) means the thesis itself is finished.
// Everything else is an in-progress label so the dashboard never shows a
// bare percentage with no context.
const STAGE_ORDER = [
  'Belum Mulai Bimbingan',
  'Sedang Bimbingan',
  'Siap Seminar Proposal',
  'Siap Sidang Akhir',
] as const;

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];
const MONTHLY_ACTIVITY_MONTHS = 6;

// The early stages follow the sessions the student really had (riwayat entries,
// never one the dosen cancelled), not the chapters: a student who has been
// supervised several times is "Sedang Bimbingan" even before the dosen has
// approved a first chapter. The later stages still need approved chapters.
function stageLabel(percent: number, sessionCount: number): string {
  if (percent >= 100) return 'Siap Sidang Akhir';
  if (percent >= 60) return 'Siap Seminar Proposal';
  if (percent > 0 || sessionCount > 0) return 'Sedang Bimbingan';
  return 'Belum Mulai Bimbingan';
}

// Self-booking trusts the email a student logs in with, so before that
// trust is extended the email must plausibly belong to that exact student:
// an ITERA student address containing their own NIM. Only enforced when an
// admin is actively setting/changing an email (see create/update below) —
// never retroactively against emails already stored before this rule
// existed.
export const STUDENT_EMAIL_DOMAIN = '@student.itera.ac.id';

// Lets a handful of internal/test accounts (a developer's own personal
// login, a QA tester) exist as real Capstone-scheme rows for testing
// without ever showing up as an invitable "teammate" to real students —
// set only where that actually matters (e.g. production), never in code.
function hiddenCapstoneTeammateNims(): string[] {
  return (process.env.CAPSTONE_TEAMMATE_HIDDEN_NIMS ?? '')
    .split(',')
    .map((nim) => nim.trim())
    .filter(Boolean);
}

function isValidStudentEmail(email: string, nim: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized.endsWith(STUDENT_EMAIL_DOMAIN)) return false;
  const localPart = normalized.split('@')[0];
  return localPart.includes(nim);
}

function assertValidStudentEmail(email: string, nim: string): void {
  if (!isValidStudentEmail(email, nim)) {
    throw new BadRequestException(
      `Email mahasiswa harus mengandung NIM (${nim}) dan diakhiri "@student.itera.ac.id".`,
    );
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    !!error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'P2002'
  );
}

export type ImportSummary = {
  created: number;
  skipped: number;
  errors: string[];
};

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    if ('richText' in value) {
      return value.richText.map((part) => part.text).join('');
    }
    if ('text' in value) return String(value.text);
    if ('result' in value) {
      const result: unknown = value.result;
      if (
        typeof result === 'string' ||
        typeof result === 'number' ||
        typeof result === 'boolean'
      ) {
        return String(result);
      }
      if (result instanceof Date) return result.toISOString();
      return '';
    }
    return '';
  }
  return String(value).trim();
}

// A 2 MB .xlsx is a zip: it can expand to millions of rows, so cap the rows.
const MAX_IMPORT_ROWS = 5000;

@Injectable()
export class ThesisStudentsService {
  private readonly logger = new Logger(ThesisStudentsService.name);

  constructor(
    private prisma: PrismaService,
    private mailer: ThesisNotificationMailer,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async sendNoActivityReminders() {
    try {
      const sent = await this.checkAndSendNoActivityReminders();
      if (sent > 0) {
        this.logger.log(`Sent ${sent} no-activity reminder email(s).`);
      }
    } catch (error) {
      this.logger.error(
        'Failed to run no-activity reminder sweep',
        error as Error,
      );
    }
  }

  /** Students registered at least NO_ACTIVITY_REMINDER_WEEKS ago who have
   * never once submitted a progress entry get a reminder email, repeated
   * every NO_ACTIVITY_REMINDER_REPEAT_DAYS until their first ThesisProgress
   * row exists — at which point the `progressEntries: { none: {} }` filter
   * excludes them and reminders stop on their own, no extra bookkeeping. */
  async checkAndSendNoActivityReminders(): Promise<number> {
    const now = new Date();
    const importCutoff = new Date(
      now.getTime() - NO_ACTIVITY_REMINDER_WEEKS * 7 * DAY_MS,
    );
    const reminderCutoff = new Date(
      now.getTime() - NO_ACTIVITY_REMINDER_REPEAT_DAYS * DAY_MS,
    );

    const candidates = await this.prisma.thesisStudent.findMany({
      where: {
        createdAt: { lte: importCutoff },
        email: { not: null },
        notifyReminderEnabled: true,
        status: 'Berjalan',
        progressEntries: { none: { cancelledAt: null } },
        OR: [
          { lastNoActivityReminderAt: null },
          { lastNoActivityReminderAt: { lte: reminderCutoff } },
        ],
      },
    });

    let sent = 0;
    for (const student of candidates) {
      if (!student.email) continue;
      const weeksSinceImport = Math.floor(
        (now.getTime() - student.createdAt.getTime()) / (7 * DAY_MS),
      );
      await this.mailer.notifyStudentNoActivity({
        to: student.email,
        locale: student.locale,
        studentName: student.name || student.nim,
        weeksSinceImport,
      });
      await this.prisma.thesisStudent.update({
        where: { id: student.id },
        data: { lastNoActivityReminderAt: now },
      });
      sent += 1;
    }
    return sent;
  }

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async sendProgressPendingReviewReminder() {
    try {
      const sent = await this.checkAndSendProgressPendingReviewReminder();
      if (sent > 0) {
        this.logger.log(
          `Sent progress-pending-review reminder for ${sent} entr${sent === 1 ? 'y' : 'ies'}.`,
        );
      }
    } catch (error) {
      this.logger.error(
        'Failed to run progress-pending-review reminder sweep',
        error as Error,
      );
    }
  }

  /** Riwayat entries filled in at least PROGRESS_REVIEW_REMINDER_HOURS ago
   * that the dosen still hasn't left a note on (dosenNotes null, status
   * still "Menunggu") get bundled into one reminder email to the dosen.
   * dosenReminderSentAt marks the entry so it's only ever reminded once —
   * reviewing it doesn't need to "clear" anything since requireNotReviewed
   * makes a reviewed entry immutable, so there's nothing left to re-remind. */
  async checkAndSendProgressPendingReviewReminder(): Promise<number> {
    const now = new Date();
    const cutoff = new Date(
      now.getTime() - PROGRESS_REVIEW_REMINDER_HOURS * 60 * 60 * 1000,
    );

    const candidates = await this.prisma.thesisProgress.findMany({
      where: {
        status: 'Menunggu',
        dosenNotes: null,
        dosenReminderSentAt: null,
        createdAt: { lte: cutoff },
      },
      include: { thesisStudent: true },
      orderBy: { createdAt: 'asc' },
    });
    if (candidates.length === 0) return 0;

    await this.mailer.notifyAdminProgressPendingReview({
      entries: candidates.map((entry) => ({
        studentName: entry.thesisStudent.name || entry.thesisStudent.nim,
        nim: entry.thesisStudent.nim,
        date: entry.date.toISOString().slice(0, 10),
        notes: entry.notes,
      })),
    });

    await this.prisma.thesisProgress.updateMany({
      where: { id: { in: candidates.map((entry) => entry.id) } },
      data: { dosenReminderSentAt: now },
    });

    return candidates.length;
  }

  findAll() {
    return this.prisma.thesisStudent.findMany({
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async findOneAny(id: string) {
    const item = await this.prisma.thesisStudent.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Thesis student "${id}" not found`);
    return item;
  }

  /**
   * The student behind a login email. A student whose bimbingan the dosen has
   * marked "Selesai" is refused here — which is what every self-service
   * endpoint (progress, documents, booking, plagiarism check...) goes through,
   * so finishing really does close the door rather than just hiding a page.
   * Only the profile read (`allowFinished`) still answers, so the dashboard
   * can tell "finished" apart from "never registered".
   */
  async findByEmail(
    email: string | undefined,
    options: { allowFinished?: boolean } = {},
  ) {
    if (!email || !email.trim()) {
      throw new BadRequestException('Email tidak ditemukan pada sesi login.');
    }
    const normalizedEmail = email.trim().toLowerCase();
    const item =
      (await this.prisma.thesisStudent.findUnique({
        where: { email: normalizedEmail },
      })) ?? (await this.tryAutoLinkEmail(normalizedEmail));

    if (!item) {
      throw new BadRequestException(
        'Email kamu belum terdaftar sebagai mahasiswa bimbingan. Ajukan sebagai mahasiswa bimbingan melalui tombol di bawah ini.',
      );
    }
    if (item.status === FINISHED_STATUS && !options.allowFinished) {
      throw new ForbiddenException(
        'Bimbingan kamu sudah selesai, jadi akses ke sistem ini sudah ditutup.',
      );
    }
    return item;
  }

  /**
   * Student self-service: the Capstone teammates a caller can pick from
   * when inviting someone onto a shared bimbingan sitting (see
   * ScheduleActivitiesService.createBookingInvites). Only name + NIM are
   * returned — never email or any other profile field — since this is
   * shown to a fellow student, not an admin. A non-Capstone or unregistered
   * caller just gets an empty list rather than an error: the invite step
   * itself already ignores this for anyone but a Capstone student.
   */
  async listCapstoneTeammates(email: string) {
    const normalized = email.trim().toLowerCase();
    const caller = await this.prisma.thesisStudent.findUnique({
      where: { email: normalized },
    });
    if (!caller || caller.scheme !== 'Capstone') return [];

    return this.prisma.thesisStudent.findMany({
      where: {
        scheme: 'Capstone',
        id: { not: caller.id },
        status: { not: FINISHED_STATUS },
        nim: { notIn: hiddenCapstoneTeammateNims() },
      },
      select: { nim: true, name: true },
      orderBy: { nim: 'asc' },
    });
  }

  /**
   * The dosen's one-time, per-booking exception: a booking that was
   * auto-cancelled for a missing riwayat gets a single 24-hour window in
   * which the student may still fill that date's riwayat (and upload its
   * file). Everything about it is decided here: the deadline is grant time
   * + 24h (never client-supplied), only an auto-cancelled booking of a
   * still-running student qualifies, it can be granted once per booking, and
   * the write is conditional so two racing clicks cannot both succeed.
   */
  async grantLateFill(bookingId: string, note?: string) {
    const booking = await this.prisma.scheduleBooking.findUnique({
      where: { id: bookingId },
      include: { thesisStudent: true, scheduleActivity: true },
    });
    if (!booking) {
      throw new NotFoundException(`Booking "${bookingId}" not found`);
    }
    if (booking.thesisStudent.status === FINISHED_STATUS) {
      throw new BadRequestException(
        'Bimbingan mahasiswa ini sudah selesai, jadi kelonggaran tidak bisa diberikan.',
      );
    }
    if (booking.cancelledAt) {
      throw new BadRequestException(
        'Sesi ini dibatalkan oleh dosen, jadi tidak perlu kelonggaran.',
      );
    }
    if (!booking.noShowAt) {
      throw new BadRequestException(
        'Booking ini tidak dibatalkan otomatis, jadi tidak perlu kelonggaran.',
      );
    }
    if (booking.lateFillGrantedAt) {
      throw new BadRequestException(
        'Kelonggaran untuk tanggal ini sudah pernah diberikan dan tidak bisa diberikan lagi.',
      );
    }
    const existing = await this.prisma.thesisProgress.findUnique({
      where: {
        thesisStudentId_date: {
          thesisStudentId: booking.thesisStudentId,
          date: booking.date,
        },
      },
    });
    if (existing) {
      throw new BadRequestException(
        'Riwayat untuk tanggal ini sudah tercatat, tidak perlu kelonggaran.',
      );
    }

    const now = new Date();
    const until = new Date(now.getTime() + LATE_FILL_WINDOW_MS);
    const cleanNote = note?.trim() || null;
    const result = await this.prisma.scheduleBooking.updateMany({
      where: {
        id: bookingId,
        noShowAt: { not: null },
        lateFillGrantedAt: null,
      },
      data: {
        lateFillGrantedAt: now,
        lateFillUntil: until,
        lateFillNote: cleanNote,
      },
    });
    if (result.count !== 1) {
      throw new BadRequestException(
        'Kelonggaran untuk tanggal ini sudah pernah diberikan dan tidak bisa diberikan lagi.',
      );
    }

    const student = booking.thesisStudent;
    if (student.email && student.notifyEmailEnabled) {
      void this.mailer
        .notifyStudentLateFillGranted({
          to: student.email,
          studentName: student.name || student.nim,
          date: booking.date.toISOString().slice(0, 10),
          startTime: booking.scheduleActivity.startTime,
          endTime: booking.scheduleActivity.endTime,
          until,
          note: cleanNote,
          locale: student.locale,
        })
        .catch(() => {});
    }
    return { bookingId, lateFillUntil: until };
  }

  /** Bookings of one student that need the dosen's attention (auto-cancelled,
   * with any late-fill grant), for the admin riwayat page. */
  async listBookingsForAdmin(studentId: string) {
    await this.findOneAny(studentId);
    const [bookings, progress] = await Promise.all([
      this.prisma.scheduleBooking.findMany({
        where: { thesisStudentId: studentId },
        include: { scheduleActivity: true },
        orderBy: { date: 'desc' },
      }),
      this.prisma.thesisProgress.findMany({
        where: { thesisStudentId: studentId },
        select: { date: true },
      }),
    ]);
    const filledDates = new Set(
      progress.map((entry) => entry.date.toISOString().slice(0, 10)),
    );
    const now = Date.now();
    return bookings.map((booking) => {
      const date = booking.date.toISOString().slice(0, 10);
      // A student the dosen added to a session that had already ended carries
      // a fill window on a booking that is still active (see
      // ScheduleActivitiesService.addExtraBooking): it reads like a late-fill.
      const state = filledDates.has(date)
        ? 'filled'
        : !booking.noShowAt && !booking.lateFillGrantedAt
          ? 'scheduled'
          : !booking.lateFillGrantedAt
            ? 'no_show'
            : booking.lateFillUntil && booking.lateFillUntil.getTime() > now
              ? 'late_open'
              : 'late_expired';
      return {
        bookingId: booking.id,
        date,
        title: booking.scheduleActivity.title,
        startTime: booking.scheduleActivity.startTime,
        endTime: booking.scheduleActivity.endTime,
        location: booking.scheduleActivity.location,
        bimbinganMode: booking.scheduleActivity.bimbinganMode,
        seatMode: bookingSeatMode(
          booking.scheduleActivity.bimbinganMode,
          booking.seatMode,
        ),
        state,
        noShowAt: booking.noShowAt,
        lateFillGrantedAt: booking.lateFillGrantedAt,
        lateFillUntil: booking.lateFillUntil,
        lateFillNote: booking.lateFillNote,
        addedByDosenAt: booking.addedByDosenAt,
        manual: booking.scheduleActivity.isManual,
      };
    });
  }

  /**
   * The dosen reopens one riwayat entry for editing ("Buka edit 24 jam"),
   * typically because the student forgot the keterangan and the entry is
   * already locked (reviewed, or its late-fill window lapsed). The window is
   * press time + 24h, computed here and never taken from the request; every
   * press sets a fresh one. Pending revision requests on the entry are
   * withdrawn, since the student now edits it directly.
   */
  async reopenProgressEdit(progressId: string) {
    const progress = await this.prisma.thesisProgress.findUnique({
      where: { id: progressId },
      include: { thesisStudent: true },
    });
    if (!progress) {
      throw new NotFoundException('Riwayat bimbingan tidak ditemukan.');
    }
    const student = progress.thesisStudent;
    if (student.status === FINISHED_STATUS) {
      throw new BadRequestException(
        'Bimbingan mahasiswa ini sudah selesai, jadi riwayatnya tidak bisa dibuka untuk diedit.',
      );
    }
    if (progress.cancelledAt) {
      throw new BadRequestException(
        'Riwayat ini milik sesi yang dibatalkan dosen, jadi tidak bisa dibuka untuk diedit.',
      );
    }
    const endsAt = await this.sessionEndFor(
      progress.thesisStudentId,
      progress.date,
    );
    if (Date.now() < endsAt.getTime()) {
      throw new BadRequestException(
        'Sesi bimbingan ini belum berakhir, jadi riwayatnya belum bisa dibuka ulang. Coba lagi setelah sesi selesai.',
      );
    }

    const now = new Date();
    const until = new Date(now.getTime() + REOPEN_EDIT_WINDOW_MS);
    const [, withdrawn] = await this.prisma.$transaction([
      this.prisma.thesisProgress.update({
        where: { id: progressId },
        data: { reopenedAt: now, reopenedUntil: until },
      }),
      this.prisma.progressRevisionRequest.updateMany({
        where: { thesisProgressId: progressId, status: 'Menunggu' },
        data: {
          status: 'Dibatalkan',
          reviewedAt: now,
          dosenNotes:
            'Dibatalkan otomatis: dosen membuka riwayat ini untuk diedit langsung.',
        },
      }),
    ]);

    let emailed = false;
    if (student.email && student.notifyEmailEnabled) {
      emailed = true;
      void this.mailer
        .notifyStudentProgressReopened({
          to: student.email,
          studentName: student.name || student.nim,
          date: progress.date.toISOString().slice(0, 10),
          until,
          locale: student.locale,
        })
        .catch(() => {});
    }
    return {
      progressId,
      reopenedAt: now,
      reopenedUntil: until,
      emailed,
      withdrawnRevisions: withdrawn.count,
    };
  }

  /** When the session(s) a riwayat date belongs to ended: the latest end
   * among the student's bookings on that date (with any per-date override of
   * the time). Without a booking (e.g. removed afterwards), the end of that
   * WIB day. */
  private async sessionEndFor(thesisStudentId: string, date: Date) {
    const ends = await this.sessionEndsByDate(thesisStudentId, date);
    return ends.get(date.toISOString().slice(0, 10)) ?? endOfWibDay(date);
  }

  private async sessionEndsByDate(thesisStudentId: string, date?: Date) {
    const bookings = await this.prisma.scheduleBooking.findMany({
      where: { thesisStudentId, ...(date ? { date } : {}) },
      include: { scheduleActivity: { include: { exceptions: true } } },
    });
    const ends = new Map<string, Date>();
    for (const booking of bookings) {
      const key = booking.date.toISOString().slice(0, 10);
      const exception = booking.scheduleActivity.exceptions.find(
        (item) => item.date.toISOString().slice(0, 10) === key,
      );
      const end = sessionInstant(
        key,
        exception?.endTime ?? booking.scheduleActivity.endTime,
      );
      const known = ends.get(key);
      if (!known || end > known) ends.set(key, end);
    }
    return ends;
  }

  /** The admin riwayat list: every entry plus when its session ended, so the
   * panel only offers "Buka edit 24 jam" where it applies. */
  async listProgressForAdmin(thesisStudentId: string) {
    const [entries, ends] = await Promise.all([
      this.listProgress(thesisStudentId),
      this.sessionEndsByDate(thesisStudentId),
    ]);
    return entries.map((entry) => {
      const key = entry.date.toISOString().slice(0, 10);
      return {
        ...entry,
        sessionEndsAt: ends.get(key) ?? endOfWibDay(key),
      };
    });
  }

  /**
   * Dosen closes a student's bimbingan. Only allowed once the student has
   * submitted a plagiarism (Turnitin) check — that submission is the last
   * step before the defence, so it's what "ready to finish" means here.
   * Idempotent.
   */
  async completeGuidance(id: string) {
    const student = await this.findOneAny(id);
    if (student.status === FINISHED_STATUS) return student;

    const checks = await this.prisma.plagiarismCheckRequest.count({
      where: { thesisStudentId: id },
    });
    if (checks === 0) {
      throw new BadRequestException(
        'Mahasiswa ini belum mengajukan cek plagiarisme (Turnitin), jadi belum bisa ditandai selesai.',
      );
    }
    return this.prisma.thesisStudent.update({
      where: { id },
      data: { status: FINISHED_STATUS },
    });
  }

  /** Undo for a mis-click (or a student who needs another round). */
  async reopenGuidance(id: string) {
    const student = await this.findOneAny(id);
    if (student.status !== FINISHED_STATUS) return student;
    return this.prisma.thesisStudent.update({
      where: { id },
      data: { status: 'Berjalan' },
    });
  }

  /** Covers admins who import a NIM without an email on file yet. If this
   * Gmail is a real ITERA student address (contains a NIM, ends in
   * @student.itera.ac.id — the same rule enforced when an admin sets one
   * by hand) and matches exactly one still-unclaimed record, a successful
   * Google login is itself proof of ownership: link it automatically so
   * the student never has to wait on the admin to type the email in first.
   * Ambiguous matches (more than one candidate) are left alone rather than
   * guessed at. */
  private async tryAutoLinkEmail(normalizedEmail: string) {
    if (!normalizedEmail.endsWith(STUDENT_EMAIL_DOMAIN)) return null;
    const localPart = normalizedEmail.split('@')[0];

    const unclaimed = await this.prisma.thesisStudent.findMany({
      where: { email: null },
      select: { id: true, nim: true },
    });
    const matches = unclaimed.filter((student) =>
      localPart.includes(student.nim),
    );
    if (matches.length !== 1) return null;

    return this.prisma.thesisStudent.update({
      where: { id: matches[0].id },
      data: { email: normalizedEmail },
    });
  }

  /** First-login gate: records that this student has read and accepted the
   * announcement page. Idempotent — re-acknowledging (e.g. a later manual
   * visit to the page) just refreshes the timestamp. */
  async acknowledgeAnnouncement(email: string) {
    const student = await this.findByEmail(email);
    await this.prisma.thesisStudent.update({
      where: { id: student.id },
      data: { announcementAckAt: new Date() },
    });
    return { success: true };
  }

  /** Admin control: clears one student's acknowledgement so their next
   * login is routed through the announcement page again — e.g. after the
   * announcement content changes and everyone needs to see it once more. */
  async resetAnnouncementAck(id: string) {
    await this.findOneAny(id);
    await this.prisma.thesisStudent.update({
      where: { id },
      data: { announcementAckAt: null },
    });
    return { success: true };
  }

  async updateMyProfile(dto: UpdateMyThesisProfileDto) {
    const student = await this.findByEmail(dto.email);
    return this.prisma.thesisStudent.update({
      where: { id: student.id },
      data: {
        name: dto.name === undefined ? undefined : dto.name.trim() || null,
        thesisTitle:
          dto.thesisTitle === undefined
            ? undefined
            : dto.thesisTitle.trim() || null,
        phone: dto.phone === undefined ? undefined : dto.phone.trim() || null,
      },
    });
  }

  create(dto: CreateThesisStudentDto) {
    const nim = dto.nim.trim();
    const email = dto.email?.trim().toLowerCase() || null;
    if (email) {
      assertValidStudentEmail(email, nim);
    }
    return this.prisma.thesisStudent.create({
      data: {
        ...dto,
        nim,
        name: dto.name?.trim() || null,
        email,
        thesisTitle: dto.thesisTitle?.trim() || null,
        proposalSeminarDate: dto.proposalSeminarDate
          ? new Date(`${dto.proposalSeminarDate}T00:00:00.000Z`)
          : undefined,
        finalExamDate: dto.finalExamDate
          ? new Date(`${dto.finalExamDate}T00:00:00.000Z`)
          : undefined,
      },
    });
  }

  /** Public self-service registration request. The email in `dto` is
   * validated for shape only by the controller's DTO — its trust comes
   * from the Next.js BFF having already overwritten it with the caller's
   * verified Google session email before this ever runs (same trust
   * boundary as acknowledgeAnnouncement/addMyProgress above). */
  async submitRequest(dto: CreateThesisStudentRequestDto) {
    const nim = dto.nim.trim();
    const name = dto.name.trim();
    const thesisTitle = dto.thesisTitle.trim();
    const email = dto.email.trim().toLowerCase();

    assertValidStudentEmail(email, nim);

    // Don't create a duplicate request for someone already registered —
    // and don't reveal *which* of nim/email matched, just that login
    // should already work.
    const existingStudent = await this.prisma.thesisStudent.findFirst({
      where: { OR: [{ email }, { nim }] },
    });
    if (existingStudent) {
      throw new BadRequestException(
        'Kamu sudah terdaftar sebagai mahasiswa bimbingan. Silakan login langsung.',
      );
    }

    const existingPending = await this.prisma.thesisStudentRequest.findFirst({
      where: { status: 'Pending', OR: [{ email }, { nim }] },
    });
    if (existingPending) {
      throw new BadRequestException(
        'Permintaan pendaftaran untuk NIM/email ini sedang diproses. Hubungi dosen pembimbing jika sudah lebih dari beberapa hari.',
      );
    }

    const request = await this.prisma.thesisStudentRequest.create({
      data: {
        nim,
        name,
        email,
        thesisTitle,
        scheme: dto.scheme,
        status: 'Pending',
        locale: normalizeLocale(dto.locale),
      },
    });

    void this.mailer
      .notifyAdminNewRegistrationRequest({ nim, name, email, thesisTitle })
      .catch(() => {});

    return { success: true, id: request.id };
  }

  listRequests(status?: string) {
    return this.prisma.thesisStudentRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  private async findRequestPendingOrThrow(id: string) {
    const request = await this.prisma.thesisStudentRequest.findUnique({
      where: { id },
    });
    if (!request) {
      throw new NotFoundException(
        `Permintaan pendaftaran "${id}" tidak ditemukan`,
      );
    }
    if (request.status !== 'Pending') {
      throw new BadRequestException(
        'Permintaan ini sudah diproses sebelumnya.',
      );
    }
    return request;
  }

  /** Approving a request either creates the ThesisStudent row or, if one
   * already exists for this nim/email (a race between two requests, or the
   * admin manually adding the student in the meantime), reuses it and only
   * fills in gaps — the goal ("this student can log in") is already true
   * either way, so this is treated as success rather than a conflict the
   * admin has no way to resolve from the UI. */
  async approveRequest(id: string) {
    const request = await this.findRequestPendingOrThrow(id);

    let student = await this.prisma.thesisStudent.findFirst({
      where: { OR: [{ email: request.email }, { nim: request.nim }] },
    });

    if (!student) {
      try {
        student = await this.prisma.thesisStudent.create({
          data: {
            nim: request.nim,
            name: request.name,
            email: request.email,
            thesisTitle: request.thesisTitle,
            scheme: request.scheme,
          },
        });
      } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        student = await this.prisma.thesisStudent.findFirst({
          where: { OR: [{ email: request.email }, { nim: request.nim }] },
        });
      }
    } else {
      student = await this.prisma.thesisStudent.update({
        where: { id: student.id },
        data: {
          name: student.name || request.name,
          email: student.email || request.email,
          thesisTitle: student.thesisTitle || request.thesisTitle,
          scheme: student.scheme || request.scheme,
        },
      });
    }

    await this.prisma.thesisStudentRequest.update({
      where: { id: request.id },
      data: {
        status: 'Approved',
        reviewedAt: new Date(),
        resultingStudentId: student!.id,
      },
    });

    void this.mailer
      .notifyStudentRequestApproved({
        to: request.email,
        locale: request.locale,
        studentName: request.name,
      })
      .catch(() => {});

    return { success: true };
  }

  async rejectRequest(id: string, dto: RejectThesisStudentRequestDto) {
    const request = await this.findRequestPendingOrThrow(id);
    const reason = dto.reason?.trim() || null;

    await this.prisma.thesisStudentRequest.update({
      where: { id: request.id },
      data: {
        status: 'Rejected',
        reviewedAt: new Date(),
        rejectionReason: reason,
      },
    });

    void this.mailer
      .notifyStudentRequestRejected({
        to: request.email,
        locale: request.locale,
        studentName: request.name,
        reason,
      })
      .catch(() => {});

    return { success: true };
  }

  async update(id: string, dto: UpdateThesisStudentDto) {
    const existing = await this.findOneAny(id);
    const nim = dto.nim?.trim() ?? existing.nim;
    const email =
      dto.email === undefined
        ? undefined
        : dto.email.trim().toLowerCase() || null;
    // Only validate when the email is actually being changed to something
    // new — resubmitting a student's existing (possibly grandfathered,
    // pre-rule) email while editing unrelated fields must keep working.
    if (email && email !== existing.email) {
      assertValidStudentEmail(email, nim);
    }
    return this.prisma.thesisStudent.update({
      where: { id },
      data: {
        ...dto,
        nim: dto.nim?.trim(),
        name: dto.name === undefined ? undefined : dto.name.trim() || null,
        email,
        thesisTitle:
          dto.thesisTitle === undefined
            ? undefined
            : dto.thesisTitle.trim() || null,
        proposalSeminarDate:
          dto.proposalSeminarDate === undefined
            ? undefined
            : dto.proposalSeminarDate
              ? new Date(`${dto.proposalSeminarDate}T00:00:00.000Z`)
              : null,
        finalExamDate:
          dto.finalExamDate === undefined
            ? undefined
            : dto.finalExamDate
              ? new Date(`${dto.finalExamDate}T00:00:00.000Z`)
              : null,
      },
    });
  }

  async remove(id: string) {
    await this.findOneAny(id);
    return this.prisma.thesisStudent.delete({ where: { id } });
  }

  async importFromExcel(buffer: Buffer): Promise<ImportSummary> {
    const workbook = new ExcelJS.Workbook();
    try {
      const normalized = await normalizeXlsxBuffer(buffer);
      await workbook.xlsx.load(normalized as never);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Failed to parse uploaded thesis-students file: ${detail}`,
      );
      throw new BadRequestException(
        `File Excel tidak valid atau rusak: ${detail}`,
      );
    }

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      throw new BadRequestException('File Excel tidak memiliki sheet data.');
    }

    const columnIndex = new Map<string, number>();
    worksheet.getRow(1).eachCell((cell, colNumber) => {
      const key = cellToString(cell.value).toLowerCase();
      if (key) columnIndex.set(key, colNumber);
    });

    const nimCol = columnIndex.get('nim');
    if (!nimCol) {
      throw new BadRequestException(
        'Kolom "NIM" tidak ditemukan. Gunakan template yang disediakan.',
      );
    }
    const nameCol = columnIndex.get('nama');
    const titleCol = columnIndex.get('judul ta');
    const emailCol = columnIndex.get('email');
    const schemeCol = columnIndex.get('skema');

    const summary: ImportSummary = { created: 0, skipped: 0, errors: [] };
    // NIMs already accepted from this same file — the DB lookup below only
    // catches rows that existed before the upload, so a file listing the
    // same NIM twice needs its own guard.
    const seenNims = new Set<string>();

    if (worksheet.rowCount > MAX_IMPORT_ROWS + 1) {
      throw new BadRequestException(
        `File terlalu besar: maksimal ${MAX_IMPORT_ROWS} baris data.`,
      );
    }
    for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
      const row = worksheet.getRow(rowNumber);
      if (row.cellCount === 0) continue;

      const nim = cellToString(row.getCell(nimCol).value);
      if (!nim) {
        summary.skipped += 1;
        summary.errors.push(`Baris ${rowNumber}: NIM kosong, dilewati.`);
        continue;
      }
      if (!/^\d+$/.test(nim)) {
        summary.skipped += 1;
        summary.errors.push(
          `Baris ${rowNumber}: NIM harus berupa angka, dilewati.`,
        );
        continue;
      }
      if (seenNims.has(nim)) {
        summary.skipped += 1;
        summary.errors.push(
          `Baris ${rowNumber}: NIM ${nim} muncul lebih dari sekali di file ini, hanya baris pertama yang dipakai.`,
        );
        continue;
      }

      const name = nameCol ? cellToString(row.getCell(nameCol).value) : '';
      const thesisTitle = titleCol
        ? cellToString(row.getCell(titleCol).value)
        : '';
      let scheme = '';
      if (schemeCol) {
        const rawScheme = cellToString(row.getCell(schemeCol).value).trim();
        if (rawScheme) {
          const match = THESIS_STUDENT_SCHEMES.find(
            (option) => option.toLowerCase() === rawScheme.toLowerCase(),
          );
          if (match) {
            scheme = match;
          } else {
            // Fall back to the schema default rather than rejecting the
            // student over one stray cell; the admin can fix it on edit.
            summary.errors.push(
              `Baris ${rowNumber}: skema "${rawScheme}" tidak dikenali (pilihan: ${THESIS_STUDENT_SCHEMES.join(', ')}), dipakai default.`,
            );
          }
        }
      }
      let email = emailCol
        ? cellToString(row.getCell(emailCol).value).toLowerCase()
        : '';
      if (email && !isValidStudentEmail(email, nim)) {
        // Don't fail the whole row over a bad email — import the student
        // without one and let the admin fix/add it later via edit, where
        // the same rule is enforced.
        summary.errors.push(
          `Baris ${rowNumber}: email "${email}" tidak sesuai format (harus mengandung NIM dan diakhiri @student.itera.ac.id), dilewati untuk baris ini.`,
        );
        email = '';
      }

      try {
        const existing = await this.prisma.thesisStudent.findUnique({
          where: { nim },
        });
        if (existing) {
          // Never overwrite an existing student's data via import — admin
          // edits (title, milestones, notes, etc.) must not be clobbered
          // by a stale or partial spreadsheet re-upload.
          summary.skipped += 1;
          summary.errors.push(
            `Baris ${rowNumber}: NIM ${nim} sudah terdaftar, data lama tidak ditimpa.`,
          );
          seenNims.add(nim);
        } else {
          await this.prisma.thesisStudent.create({
            data: {
              nim,
              name: name || null,
              thesisTitle: thesisTitle || null,
              email: email || null,
              ...(scheme ? { scheme } : {}),
            },
          });
          seenNims.add(nim);
          summary.created += 1;
        }
      } catch {
        summary.skipped += 1;
        summary.errors.push(`Baris ${rowNumber}: gagal disimpan (NIM ${nim}).`);
      }
    }

    return summary;
  }

  /** Includes each entry's linked chapter (via its document, if any) so the
   * riwayat UI can show "this session was about Bab II" alongside the date
   * and status — a session can be about zero or one chapter in practice. */
  listProgress(thesisStudentId: string) {
    return this.prisma.thesisProgress
      .findMany({
        where: { thesisStudentId },
        orderBy: { date: 'desc' },
        include: { documents: { select: { category: true } } },
      })
      .then((rows) =>
        rows.map(({ documents, ...progress }) => ({
          ...progress,
          category: documents[0]?.category ?? null,
        })),
      );
  }

  /** Same percent/stageLabel computation as the admin dashboard, scoped to
   * one student — used by the student's own dashboard ("Tahap Saat Ini"). */
  async getMyInsight(student: { id: string; createdAt: Date }) {
    const [entries, documents] = await Promise.all([
      this.prisma.thesisProgress.findMany({
        // A session the dosen cancelled does not count as a bimbingan.
        where: { thesisStudentId: student.id, cancelledAt: null },
        orderBy: { date: 'desc' },
      }),
      this.prisma.thesisDocument.findMany({
        where: { thesisStudentId: student.id },
      }),
    ]);
    const insight = this.computeStudentInsight(
      student,
      entries,
      documents,
      new Date(),
    );
    return {
      percent: insight.percent,
      phase: insight.phase,
      stageLabel: insight.stageLabel,
    };
  }

  async getProgressAny(id: string) {
    const item = await this.prisma.thesisProgress.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Thesis progress "${id}" not found`);
    return item;
  }

  /** A progress entry may only be recorded for a date the student has
   * actually booked a bimbingan session on — otherwise a student could
   * log "progress" without ever having had a bimbingan, which is exactly
   * what this is meant to prevent.
   *
   * A booking that was auto-cancelled for a missing riwayat stays closed —
   * unless the dosen granted its one-time 24-hour late-fill, in which case it
   * is open until `lateFillUntil` and the caller gets that deadline back so
   * the entry can carry it. Once the window has lapsed the date is closed for
   * good ("dianggap tidak bimbingan"). */
  private async requireBookedDate(
    thesisStudentId: string,
    date: string,
  ): Promise<{ lateFillUntil: Date | null }> {
    const day = new Date(`${date}T00:00:00.000Z`);
    const bookings = await this.prisma.scheduleBooking.findMany({
      where: { thesisStudentId, date: day },
    });

    // An ordinary active booking: open, no deadline. An active booking that
    // carries a fill window is one the dosen added after its session had
    // already ended (see ScheduleActivitiesService.addExtraBooking) — it is
    // handled like a late-fill below, so the window really closes on time
    // even before the no-show sweep gets round to voiding it.
    if (
      bookings.some(
        (booking) => !booking.noShowAt && !booking.lateFillGrantedAt,
      )
    ) {
      return { lateFillUntil: null };
    }

    const now = Date.now();
    const open = bookings.find(
      (booking) =>
        booking.lateFillGrantedAt &&
        booking.lateFillUntil &&
        booking.lateFillUntil.getTime() > now,
    );
    if (open?.lateFillUntil) return { lateFillUntil: open.lateFillUntil };

    if (bookings.some((booking) => booking.lateFillGrantedAt)) {
      throw new BadRequestException(
        'Batas waktu 24 jam untuk melengkapi riwayat pada tanggal ini sudah lewat, jadi tanggal ini dianggap tidak ada bimbingan.',
      );
    }
    // A no-show booking still exists as a row (it's marked, not deleted) —
    // distinguish "you missed the deadline" from "you never booked at all".
    if (bookings.length > 0) {
      const hours = bookings[0].fillDeadlineHours ?? FILL_DEADLINE_HOURS;
      throw new BadRequestException(
        `Jadwal bimbingan pada tanggal ini sudah otomatis dibatalkan karena riwayat tidak diisi tepat waktu (maksimal ${hours} jam sebelum jadwal).`,
      );
    }
    throw new BadRequestException(
      'Tanggal ini belum terdaftar sebagai jadwal bimbingan. Daftar jadwal bimbingan terlebih dahulu di halaman Jadwal Bimbingan.',
    );
  }

  /** An entry created inside a late-fill window can only be completed (file,
   * notes, linked documents, deletion) until that window closes — otherwise
   * the 24 hours would be a formality the student could work around by
   * editing the entry afterwards. */
  private assertProgressOpen(progress: {
    lateFillUntil: Date | null;
    reopenedUntil?: Date | null;
  }) {
    // The dosen's "Buka edit 24 jam" decides on its own: open while it runs
    // (even past a lapsed late-fill), locked again for good once it lapses.
    if (progress.reopenedUntil) {
      if (isReopenOpen(progress)) return;
      throw new BadRequestException(
        'Waktu 24 jam untuk mengedit riwayat yang dibuka dosen sudah habis, jadi riwayat ini terkunci lagi.',
      );
    }
    if (
      progress.lateFillUntil &&
      progress.lateFillUntil.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'Batas waktu 24 jam untuk melengkapi riwayat terlambat ini sudah lewat, jadi tidak bisa diubah lagi.',
      );
    }
  }

  async addProgress(thesisStudentId: string, dto: CreateThesisProgressDto) {
    const { lateFillUntil } = await this.requireBookedDate(
      thesisStudentId,
      dto.date,
    );
    try {
      const progress = await this.prisma.thesisProgress.create({
        data: {
          thesisStudentId,
          date: new Date(`${dto.date}T00:00:00.000Z`),
          notes: dto.notes?.trim() || null,
          driveLink: dto.driveLink?.trim() || null,
          lateFillUntil,
        },
      });
      // Fire-and-forget: the mailer never throws (it catches internally),
      // but this is wrapped anyway so a submission never waits on SMTP.
      void this.sendNewProgressNotification(thesisStudentId, progress).catch(
        () => {},
      );
      return progress;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new BadRequestException(
          'Sudah ada progress yang tercatat untuk tanggal ini. Edit entri yang sudah ada.',
        );
      }
      throw error;
    }
  }

  private async sendNewProgressNotification(
    thesisStudentId: string,
    progress: { date: Date; notes: string | null },
  ) {
    const student = await this.prisma.thesisStudent.findUnique({
      where: { id: thesisStudentId },
    });
    if (!student) return;
    await this.mailer.notifyAdminNewProgress({
      studentName: student.name || student.nim,
      nim: student.nim,
      date: progress.date.toISOString().slice(0, 10),
      notes: progress.notes,
    });
  }

  /** Verifies `progressId` belongs to the student matching `email`, throwing
   * NotFoundException otherwise — used to guard update/delete so one
   * student can never touch another's progress entries. */
  private async requireOwnProgress(progressId: string, email: string) {
    const [progress, student] = await Promise.all([
      this.getProgressAny(progressId),
      this.findByEmail(email),
    ]);
    if (progress.thesisStudentId !== student.id) {
      throw new NotFoundException(`Thesis progress "${progressId}" not found`);
    }
    return progress;
  }

  /** Once a dosen has left a note on an entry, it becomes a fixed record
   * of what was reviewed — a student can no longer edit or delete it. A
   * correction goes into a new entry at the next bimbingan session instead. */
  private requireNotReviewed(progress: { dosenNotes: string | null }) {
    if (progress.dosenNotes) {
      throw new BadRequestException(
        'Progress ini sudah diberi catatan dosen dan tidak bisa diubah atau dihapus lagi.',
      );
    }
  }

  async updateProgress(
    progressId: string,
    dto: UpdateThesisProgressDto,
    file?: Express.Multer.File,
  ) {
    const current = await this.requireOwnProgress(progressId, dto.email);
    // A reviewed entry is a fixed record, unless the dosen reopened it.
    const reopened = isReopenOpen(current);
    // A lapsed reopen window says so first: that is what the student needs
    // to hear, rather than the review that originally locked the entry.
    if (current.reopenedUntil && !reopened) this.assertProgressOpen(current);
    if (!reopened) this.requireNotReviewed(current);
    this.assertProgressOpen(current);

    const currentDateKey = current.date.toISOString().slice(0, 10);
    let lateFillUntil: Date | null = null;
    if (dto.date && dto.date !== currentDateKey) {
      // A late entry is tied to the one date the dosen reopened.
      if (current.lateFillUntil) {
        throw new BadRequestException(
          'Tanggal riwayat terlambat tidak bisa diubah.',
        );
      }
      // So is an entry the dosen opened for editing.
      if (current.reopenedUntil) {
        throw new BadRequestException(
          'Tanggal riwayat yang dibuka dosen untuk diedit tidak bisa diubah.',
        );
      }
      ({ lateFillUntil } = await this.requireBookedDate(
        current.thesisStudentId,
        dto.date,
      ));
    }

    if (file) {
      await this.saveProgressFile(progressId, file);
    } else if (dto.removeFile === 'true' && current.fileName) {
      deleteThesisProgressFile(progressId, extname(current.fileName));
      await this.prisma.thesisProgress.update({
        where: { id: progressId },
        data: { fileName: null },
      });
    }

    try {
      return await this.prisma.thesisProgress.update({
        where: { id: progressId },
        data: {
          date: dto.date ? new Date(`${dto.date}T00:00:00.000Z`) : undefined,
          lateFillUntil: lateFillUntil ?? undefined,
          // A reviewed entry edited through the dosen's reopen window has new
          // content, so it goes back to waiting for a fresh review — the
          // same rule as an approved revision request.
          status: reopened && current.dosenNotes ? 'Menunggu' : undefined,
          notes: dto.notes === undefined ? undefined : dto.notes.trim() || null,
          driveLink:
            dto.driveLink === undefined
              ? undefined
              : dto.driveLink.trim() || null,
        },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new BadRequestException(
          'Sudah ada progress yang tercatat untuk tanggal ini. Pilih tanggal lain.',
        );
      }
      throw error;
    }
  }

  async removeProgress(progressId: string, email: string) {
    const progress = await this.requireOwnProgress(progressId, email);
    this.requireNotReviewed(progress);
    this.assertProgressOpen(progress);
    if (progress.fileName) {
      deleteThesisProgressFile(progressId, extname(progress.fileName));
    }
    await this.prisma.thesisProgress.delete({ where: { id: progressId } });
    return { success: true };
  }

  async saveProgressFile(progressId: string, file: Express.Multer.File) {
    const extension = extensionForProgressMimetype(file.mimetype);
    if (!extension) {
      throw new BadRequestException(
        'Tipe file tidak didukung. Gunakan PDF atau DOCX.',
      );
    }
    // Covers the PATCH path too, which reaches here without the controller's
    // own pre-check: the bytes must actually be a PDF/DOCX, not just be
    // labelled as one.
    assertMatchingSignature(
      file,
      'Isi file tidak cocok dengan tipe PDF atau DOCX.',
    );

    const existing = await this.prisma.thesisProgress.findUnique({
      where: { id: progressId },
      select: { fileName: true },
    });
    if (existing?.fileName) {
      deleteThesisProgressFile(progressId, extname(existing.fileName));
    }

    ensureThesisProgressUploadDir();
    writeFileSync(thesisProgressFilePath(progressId, extension), file.buffer);

    // Stored as-is in the DB and echoed back in Content-Disposition on
    // download, so strip path separators, quotes and control characters
    // before it ever gets that far.
    const baseName = sanitizeUploadFilename(
      file.originalname.replace(/\.[^./\\]+$/, ''),
    );
    const displayName = `${baseName}${extension}`;

    return this.prisma.thesisProgress.update({
      where: { id: progressId },
      data: { fileName: displayName },
    });
  }

  /** Download guard for the student-facing file route: resolves the entry
   * only if it belongs to the caller, so an id alone is never enough. */
  async getOwnProgressForDownload(progressId: string, email: string) {
    return this.requireOwnProgress(progressId, email);
  }

  progressFilePath(progress: { id: string; fileName: string | null }): string {
    if (!progress.fileName) {
      throw new NotFoundException('Progress entry has no attached file');
    }
    return thesisProgressFilePath(progress.id, extname(progress.fileName));
  }

  /** Saves the student's own signature image — one per student, overwriting
   * whatever was there before. Embedded at render time into generated
   * documents (see ThesisApprovalLetterPdfService), never frozen into a
   * snapshot: like the fixed supervisor fields, it is drawn fresh each time. */
  async saveSignature(email: string, file: Express.Multer.File) {
    const extension = extensionForSignatureMimetype(file.mimetype);
    if (!extension) {
      throw new BadRequestException(
        'Tipe file tidak didukung. Gunakan PNG atau JPG.',
      );
    }
    assertMatchingSignature(
      file,
      'Isi file tidak cocok dengan tipe PNG atau JPG.',
    );

    const student = await this.findByEmail(email);
    if (student.signatureFileName) {
      deleteThesisSignatureFile(student.id, extname(student.signatureFileName));
    }

    ensureThesisSignatureUploadDir();
    writeFileSync(thesisSignatureFilePath(student.id, extension), file.buffer);

    const baseName = sanitizeUploadFilename(
      file.originalname.replace(/\.[^./\\]+$/, ''),
      'tanda-tangan',
    );
    const displayName = `${baseName}${extension}`;
    await this.prisma.thesisStudent.update({
      where: { id: student.id },
      data: { signatureFileName: displayName },
    });
    return { signatureFileName: displayName };
  }

  /** Reads the student's own signature off disk for the profile preview and
   * for embedding into generated PDFs. Returns null if none was uploaded. */
  async getSignatureFile(
    email: string,
  ): Promise<{ buffer: Buffer; mimetype: string } | null> {
    const student = await this.findByEmail(email);
    return this.readSignatureFile(student.id, student.signatureFileName);
  }

  /** Same read, scoped by thesisStudentId instead of email — used when
   * rendering an approval letter, where the caller already has the id. */
  readSignatureFile(
    studentId: string,
    signatureFileName: string | null,
  ): { buffer: Buffer; mimetype: string } | null {
    if (!signatureFileName) return null;
    const extension = extname(signatureFileName);
    const path = thesisSignatureFilePath(studentId, extension);
    if (!existsSync(path)) return null;
    const mimetype = extension === '.png' ? 'image/png' : 'image/jpeg';
    return { buffer: readFileSync(path), mimetype };
  }

  /** Admin-only: dosen sets a status + optional note on a student's
   * progress entry. No ownership check — the caller is already gated by
   * JwtAuthGuard on the controller route. */
  async reviewProgress(progressId: string, dto: ReviewThesisProgressDto) {
    await this.getProgressAny(progressId);
    const updated = await this.prisma.thesisProgress.update({
      where: { id: progressId },
      data: {
        status: dto.status,
        dosenNotes:
          dto.dosenNotes === undefined
            ? undefined
            : dto.dosenNotes.trim() || null,
      },
    });
    void this.sendReviewNotification(updated).catch(() => {});
    return updated;
  }

  private async sendReviewNotification(progress: {
    thesisStudentId: string;
    date: Date;
    status: string;
    dosenNotes: string | null;
  }) {
    const student = await this.prisma.thesisStudent.findUnique({
      where: { id: progress.thesisStudentId },
    });
    if (!student?.email || !student.notifyEmailEnabled) return;
    await this.mailer.notifyStudentReviewed({
      to: student.email,
      locale: student.locale,
      studentName: student.name || student.nim,
      date: progress.date.toISOString().slice(0, 10),
      status: progress.status,
      dosenNotes: progress.dosenNotes,
    });
  }

  listDocuments(thesisStudentId: string) {
    return this.prisma.thesisDocument.findMany({
      where: { thesisStudentId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getDocumentAny(id: string) {
    const item = await this.prisma.thesisDocument.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`Thesis document "${id}" not found`);
    return item;
  }

  private async requireOwnDocument(documentId: string, email: string) {
    const [document, student] = await Promise.all([
      this.getDocumentAny(documentId),
      this.findByEmail(email),
    ]);
    if (document.thesisStudentId !== student.id) {
      throw new NotFoundException(`Thesis document "${documentId}" not found`);
    }
    return document;
  }

  async addDocument(thesisStudentId: string, dto: CreateThesisDocumentDto) {
    let thesisProgressId: string | null = null;
    if (dto.progressId) {
      // Only link to a progress entry that actually belongs to this
      // student — otherwise a document could be pinned to someone else's
      // session and count toward the wrong person's approved chapters.
      const progress = await this.prisma.thesisProgress.findUnique({
        where: { id: dto.progressId },
        select: {
          thesisStudentId: true,
          lateFillUntil: true,
          reopenedUntil: true,
        },
      });
      if (progress?.thesisStudentId === thesisStudentId) {
        // Linking a document is completing the entry, so a lapsed late-fill
        // window closes it here too.
        this.assertProgressOpen(progress);
        thesisProgressId = dto.progressId;
      }
    }

    return this.prisma.thesisDocument.create({
      data: {
        thesisStudentId,
        thesisProgressId,
        category: dto.category,
        title: dto.title?.trim() || null,
        driveLink: dto.driveLink.trim(),
      },
    });
  }

  async removeDocument(documentId: string, email: string) {
    const document = await this.requireOwnDocument(documentId, email);
    // Once a document is tied to a recorded bimbingan session it's part of
    // the official history that percent/phase is computed from — letting a
    // student pull it back out afterward would let them erase that record.
    if (document.thesisProgressId) {
      throw new BadRequestException(
        'Dokumen ini sudah tercatat sebagai bagian dari riwayat bimbingan dan tidak bisa dihapus lagi.',
      );
    }
    await this.prisma.thesisDocument.delete({ where: { id: documentId } });
    return { success: true };
  }

  async reviewDocument(documentId: string, dto: ReviewThesisDocumentDto) {
    await this.getDocumentAny(documentId);
    return this.prisma.thesisDocument.update({
      where: { id: documentId },
      data: {
        status: dto.status,
        dosenNotes:
          dto.dosenNotes === undefined
            ? undefined
            : dto.dosenNotes.trim() || null,
        reviewedAt: new Date(),
      },
    });
  }

  /** Cross-student worklist for the admin bell — every document still
   * awaiting a first review, newest first. Mirrors how the plagiarism-check
   * bell already fetches its own admin-wide list and filters client-side. */
  listDocumentsNeedingReview() {
    return this.prisma.thesisDocument.findMany({
      where: { status: 'Menunggu' },
      include: { thesisStudent: { select: { nim: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Shared per-student computation used by both the dashboard summary and
   * the full roster table, so "phase/percent/needs-attention" is defined
   * in exactly one place.
   */
  private computeStudentInsight(
    student: { id: string; createdAt: Date },
    entries: { id: string; date: Date; status: string; notes: string | null }[],
    documents: { category: string; thesisProgressId: string | null }[],
    now: Date,
  ) {
    // A chapter only counts once the bimbingan session it was submitted
    // with has actually been approved — an attached link by itself isn't
    // enough, since the dosen may still ask for revisions.
    const approvedProgressIds = new Set(
      entries
        .filter((entry) => entry.status === 'Disetujui')
        .map((entry) => entry.id),
    );

    // Each approved chapter is worth 20% on its own — not "reached chapter
    // N implies N*20%". A student with only Bab II approved (Bab I still
    // "Perlu Revisi") is at 20%, not 40%: only the distinct set of actually
    // *approved* chapters counts, regardless of chapter order.
    let phase: string | null = null;
    let highestApprovedWeight = 0;
    const approvedCategories = new Set<string>();
    for (const document of documents) {
      if (
        !document.thesisProgressId ||
        !approvedProgressIds.has(document.thesisProgressId)
      ) {
        continue;
      }
      const weight = CHAPTER_WEIGHT.get(document.category);
      if (weight === undefined) continue;
      approvedCategories.add(document.category);
      if (weight > highestApprovedWeight) {
        highestApprovedWeight = weight;
        phase = document.category;
      }
    }
    const percent = Math.min(100, approvedCategories.size * 20);

    const latest = entries[0];
    const daysSinceLast = latest
      ? Math.floor((now.getTime() - latest.date.getTime()) / DAY_MS)
      : Math.floor((now.getTime() - student.createdAt.getTime()) / DAY_MS);

    let attentionStatus: string | null = null;
    let attentionNote: string | null = null;

    if (latest?.status === 'Perlu Revisi') {
      attentionStatus = 'Revisi';
      attentionNote = latest.notes || 'Perlu revisi';
    } else if (
      daysSinceLast > NO_PROGRESS_WINDOW_DAYS &&
      entries.length < NO_PROGRESS_MAX_COUNT &&
      percent <= NO_PROGRESS_MAX_PERCENT
    ) {
      attentionStatus = 'Terlambat';
      const monthsSince = Math.floor(daysSinceLast / 30);
      attentionNote = `${latest ? `Belum bimbingan > ${monthsSince} bulan` : 'Belum pernah bimbingan'}, baru ${entries.length}x, masih ${phase ?? 'belum ada dokumen'}`;
    }

    return {
      phase,
      percent,
      stageLabel: stageLabel(percent, entries.length),
      bimbinganCount: entries.length,
      daysSinceLast,
      attentionStatus,
      attentionNote,
    };
  }

  /** The chapter a student should bring to their *next* bimbingan — one
   * past the highest chapter already approved, or Bab I if none is
   * approved yet, or null once every chapter is approved. Used by the
   * schedule-activities H-1 session reminder so the email can tell a
   * student what to prepare, not just when. */
  async getNextChapterToPrepare(
    thesisStudentId: string,
  ): Promise<string | null> {
    const [approvedProgress, documents] = await Promise.all([
      this.prisma.thesisProgress.findMany({
        // A cancelled session never counted, so its approved chapter doesn't either.
        where: { thesisStudentId, status: 'Disetujui', cancelledAt: null },
        select: { id: true },
      }),
      this.prisma.thesisDocument.findMany({
        where: { thesisStudentId },
        select: { category: true, thesisProgressId: true },
      }),
    ]);
    const approvedIds = new Set(approvedProgress.map((entry) => entry.id));

    let highestApprovedIndex = -1;
    for (const document of documents) {
      if (
        !document.thesisProgressId ||
        !approvedIds.has(document.thesisProgressId)
      ) {
        continue;
      }
      const index = THESIS_DOCUMENT_CATEGORIES.indexOf(
        document.category as (typeof THESIS_DOCUMENT_CATEGORIES)[number],
      );
      if (index > highestApprovedIndex) highestApprovedIndex = index;
    }

    return THESIS_DOCUMENT_CATEGORIES[highestApprovedIndex + 1] ?? null;
  }

  /**
   * Full roster annotated with the same progress signals as the dashboard
   * — used by the "Daftar Mahasiswa" table so it can be searched and
   * sorted by bimbingan count / phase / attention status, not just name.
   */
  async findAllWithProgress() {
    const now = new Date();
    const [students, allProgress, allDocuments, allChecks, approvedLetters] =
      await Promise.all([
        this.prisma.thesisStudent.findMany({ orderBy: { order: 'asc' } }),
        this.prisma.thesisProgress.findMany({
          where: { cancelledAt: null },
          orderBy: { date: 'desc' },
        }),
        this.prisma.thesisDocument.findMany(),
        this.prisma.plagiarismCheckRequest.findMany({
          select: { thesisStudentId: true, status: true },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.thesisApprovalLetter.findMany({
          where: { status: 'Disetujui' },
          select: { thesisStudentId: true, type: true },
        }),
      ]);
    const proposalApprovedIds = new Set(
      approvedLetters
        .filter((letter) => letter.type === 'proposal')
        .map((letter) => letter.thesisStudentId),
    );
    const sidangApprovedIds = new Set(
      approvedLetters
        .filter((letter) => letter.type === 'sidang')
        .map((letter) => letter.thesisStudentId),
    );
    // Newest first, so the first row seen per student is their latest check.
    const checksByStudent = new Map<
      string,
      { count: number; latest: string }
    >();
    for (const check of allChecks) {
      const entry = checksByStudent.get(check.thesisStudentId);
      if (entry) entry.count += 1;
      else
        checksByStudent.set(check.thesisStudentId, {
          count: 1,
          latest: check.status,
        });
    }

    const progressByStudent = new Map<string, typeof allProgress>();
    for (const entry of allProgress) {
      const list = progressByStudent.get(entry.thesisStudentId) ?? [];
      list.push(entry);
      progressByStudent.set(entry.thesisStudentId, list);
    }
    const documentsByStudent = new Map<string, typeof allDocuments>();
    for (const document of allDocuments) {
      const list = documentsByStudent.get(document.thesisStudentId) ?? [];
      list.push(document);
      documentsByStudent.set(document.thesisStudentId, list);
    }

    return students.map((student) => {
      const insight = this.computeStudentInsight(
        student,
        progressByStudent.get(student.id) ?? [],
        documentsByStudent.get(student.id) ?? [],
        now,
      );
      return {
        ...student,
        bimbinganCount: insight.bimbinganCount,
        phase: insight.phase,
        percent: insight.percent,
        stageLabel: insight.stageLabel,
        needsAttention: Boolean(insight.attentionStatus),
        attentionStatus: insight.attentionStatus,
        attentionNote: insight.attentionNote,
        plagiarismCheckCount: checksByStudent.get(student.id)?.count ?? 0,
        latestPlagiarismStatus: checksByStudent.get(student.id)?.latest ?? null,
        proposalApproved: proposalApprovedIds.has(student.id),
        sidangApproved: sidangApprovedIds.has(student.id),
        bimbinganBlock: blockPayload(student, now),
      };
    });
  }

  /** Counts backing the two header notification bells: new self-booked
   * bimbingan requests (last 7 days, mirroring the "new document" window
   * used elsewhere), and progress entries still awaiting a dosen's review. */
  async getNotifications() {
    const windowStart = new Date(
      Date.now() - NEW_DOCUMENT_WINDOW_DAYS * DAY_MS,
    );
    const bookingWhere = {
      createdAt: { gte: windowStart },
      scheduleActivity: { category: 'Bimbingan' },
    };
    // A cancelled session needs no review, so it never joins the bell.
    const reviewWhere = { status: 'Menunggu', cancelledAt: null };
    const displayName = (student: { name: string | null; nim: string }) =>
      student.name || student.nim;

    const [
      bookingRequestsCount,
      pendingReviewCount,
      bookings,
      pendingProgress,
      pendingRevisions,
      modeSwitchRows,
    ] = await Promise.all([
      this.prisma.scheduleBooking.count({ where: bookingWhere }),
      this.prisma.thesisProgress.count({ where: reviewWhere }),
      this.prisma.scheduleBooking.findMany({
        where: bookingWhere,
        include: { thesisStudent: true, scheduleActivity: true },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      this.prisma.thesisProgress.findMany({
        where: reviewWhere,
        include: { thesisStudent: true },
        orderBy: { date: 'desc' },
        take: 8,
      }),
      this.prisma.progressRevisionRequest.findMany({
        where: { status: 'Menunggu' },
        include: { thesisStudent: true, progress: { select: { date: true } } },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      // Students who moved their own hybrid booking between modes lately: the
      // dosen needs to know the room headcount changed.
      this.prisma.scheduleBooking.findMany({
        where: {
          seatModeChangedAt: { gte: windowStart },
          scheduleActivity: { category: 'Bimbingan', bimbinganMode: 'hybrid' },
        },
        include: { thesisStudent: true },
        orderBy: { seatModeChangedAt: 'desc' },
        take: 20,
      }),
    ]);
    const pendingRevisionCount =
      await this.prisma.progressRevisionRequest.count({
        where: { status: 'Menunggu' },
      });

    return {
      bookingRequestsCount,
      // Revision requests wait on the supervisor just like new entries do,
      // so they share the "to review" bell.
      pendingReviewCount: pendingReviewCount + pendingRevisionCount,
      bookingRequests: bookings.map((booking) => ({
        id: booking.id,
        studentId: booking.thesisStudentId,
        studentName: displayName(booking.thesisStudent),
        date: booking.date.toISOString().slice(0, 10),
        activityId: booking.scheduleActivityId,
        activityTitle: booking.scheduleActivity.title,
        location: booking.scheduleActivity.location,
        createdAt: booking.createdAt,
      })),
      modeSwitches: modeSwitchRows.map((booking) => {
        const to: SeatMode = bookingSeatMode('hybrid', booking.seatMode)!;
        return {
          bookingId: booking.id,
          studentId: booking.thesisStudentId,
          studentName: displayName(booking.thesisStudent),
          date: booking.date.toISOString().slice(0, 10),
          activityId: booking.scheduleActivityId,
          // Not stored; only two modes exist, so it was the other one.
          from: to === 'async' ? 'sync_luring' : 'async',
          to,
          changedAt: booking.seatModeChangedAt,
        };
      }),
      pendingReviews: [
        ...pendingRevisions.map((revision) => ({
          id: `revision-${revision.id}`,
          studentId: revision.thesisStudentId,
          studentName: displayName(revision.thesisStudent),
          date: revision.progress.date.toISOString().slice(0, 10),
          notes: `Permintaan revisi: ${revision.reason}`,
        })),
        ...pendingProgress.map((progress) => ({
          id: progress.id,
          studentId: progress.thesisStudentId,
          studentName: displayName(progress.thesisStudent),
          date: progress.date.toISOString().slice(0, 10),
          notes: progress.notes,
        })),
      ],
    };
  }

  /**
   * The student's bimbingan booking after a session was just voided for a
   * missing riwayat. Counts the misses in a row (a session that went ahead, a
   * dosen cancellation or a forgiven miss all stop or skip the count): the
   * first blocks booking for TEMPORARY_BLOCK_DAYS, a second in a row blocks it
   * until the dosen lifts it. Emails the student when the block changes.
   */
  async applyBimbinganBlock(studentId: string, now = new Date()) {
    const student = await this.prisma.thesisStudent.findUnique({
      where: { id: studentId },
    });
    if (!student) return null;
    const newest = await this.prisma.scheduleBooking.findFirst({
      where: {
        thesisStudentId: studentId,
        autoCancelledAt: { not: null },
        scheduleActivity: { category: 'Bimbingan' },
      },
      orderBy: { date: 'desc' },
    });
    if (!newest) return null;
    const [bookings, progress] = await Promise.all([
      this.prisma.scheduleBooking.findMany({
        where: {
          thesisStudentId: studentId,
          date: { lte: newest.date },
          scheduleActivity: { category: 'Bimbingan' },
        },
        orderBy: { date: 'desc' },
        take: 12,
      }),
      this.prisma.thesisProgress.findMany({
        where: { thesisStudentId: studentId, cancelledAt: null },
        select: { date: true },
      }),
    ]);
    const filled = new Set(
      progress.map((entry) => entry.date.toISOString().slice(0, 10)),
    );
    const streak = consecutiveMisses(
      bookings.map((booking) =>
        classifyBooking(
          booking,
          filled.has(booking.date.toISOString().slice(0, 10)),
          student.bimbinganStreakResetAt,
        ),
      ),
    );
    const decision = decideBlock(streak, now);
    if (!decision) return null;
    // Already blocked for good: nothing more to do, and no second email.
    if (activeBlock(student, now)?.kind === 'permanent') return null;

    await this.prisma.thesisStudent.update({
      where: { id: studentId },
      data: {
        bimbinganBlockedAt: now,
        bimbinganBlockPermanent: decision.kind === 'permanent',
        bimbinganBlockedUntil:
          decision.kind === 'temporary' ? decision.until : null,
      },
    });
    if (student.email && student.notifyEmailEnabled) {
      void this.mailer
        .notifyStudentBimbinganBlocked({
          to: student.email,
          studentName: student.name || student.nim,
          date: newest.date.toISOString().slice(0, 10),
          kind: decision.kind,
          until: decision.kind === 'temporary' ? decision.until : null,
          fillDeadlineHours: newest.fillDeadlineHours,
          locale: student.locale,
        })
        .catch(() => {});
    }
    return decision;
  }

  /**
   * The dosen lifts a block, temporary or permanent. Misses so far stop
   * counting (bimbinganStreakResetAt), so the same ones cannot block the
   * student again, and the student is emailed and sees it in the bell.
   */
  async unblockBimbingan(studentId: string) {
    const student = await this.findOneAny(studentId);
    const now = new Date();
    if (!activeBlock(student, now)) {
      throw new BadRequestException('Mahasiswa ini sedang tidak diblokir.');
    }
    await this.prisma.thesisStudent.update({
      where: { id: studentId },
      data: {
        bimbinganBlockedAt: null,
        bimbinganBlockedUntil: null,
        bimbinganBlockPermanent: false,
        bimbinganStreakResetAt: now,
        bimbinganUnblockedAt: now,
      },
    });
    if (student.email && student.notifyEmailEnabled) {
      void this.mailer
        .notifyStudentBimbinganUnblocked({
          to: student.email,
          studentName: student.name || student.nim,
          locale: student.locale,
        })
        .catch(() => {});
    }
    return { success: true };
  }

  /** Student-facing bell: every event that also emails this student —
   * a dosen review, a no-activity/fill/session reminder, an auto-cancelled
   * booking, a registration approval, or a plagiarism-check verdict —
   * unioned into one list so nothing requires checking email to notice. */
  async getMyNotifications(email: string) {
    const student = await this.findByEmail(email);
    const windowStart = new Date(
      Date.now() - NEW_DOCUMENT_WINDOW_DAYS * DAY_MS,
    );
    const locale = normalizeLocale(student.locale);
    const dateLabel = (value: Date) => value.toISOString().slice(0, 10);
    const copy = NOTIFICATION_COPY[locale];
    const status = (value: string) => statusLabel(value, locale);

    const todayUtcMidnight = new Date(new Date().toISOString().slice(0, 10));
    const [
      reviewedProgress,
      cancelledBookings,
      fillReminderBookings,
      sessionReminderBookings,
      approvedRequests,
      reviewedPlagiarism,
      reviewedFeedbackReports,
      reviewedDocuments,
      upcomingScheduleNotifications,
      announcementRecipients,
      decidedRevisions,
      reviewedApprovalLetters,
      firstFillReminders,
      secondFillReminders,
      activeUpcomingBookings,
      filledProgressRows,
    ] = await Promise.all([
      this.prisma.thesisProgress.findMany({
        where: {
          thesisStudentId: student.id,
          status: { not: 'Menunggu' },
          cancelledAt: null,
          updatedAt: { gte: windowStart },
        },
        orderBy: { updatedAt: 'desc' },
        take: 8,
      }),
      this.prisma.scheduleBooking.findMany({
        where: { thesisStudentId: student.id, noShowAt: { gte: windowStart } },
        include: { scheduleActivity: true },
        orderBy: { noShowAt: 'desc' },
        take: 8,
      }),
      this.prisma.scheduleBooking.findMany({
        where: {
          thesisStudentId: student.id,
          noShowAt: null,
          unfilledReminderSentAt: { gte: windowStart },
        },
        include: { scheduleActivity: true },
        orderBy: { unfilledReminderSentAt: 'desc' },
        take: 8,
      }),
      this.prisma.scheduleBooking.findMany({
        where: {
          thesisStudentId: student.id,
          noShowAt: null,
          filledReminderSentAt: { gte: windowStart },
        },
        include: { scheduleActivity: { include: { exceptions: true } } },
        orderBy: { filledReminderSentAt: 'desc' },
        take: 8,
      }),
      student.email
        ? this.prisma.thesisStudentRequest.findMany({
            where: {
              email: student.email,
              status: 'Approved',
              reviewedAt: { gte: windowStart },
            },
            orderBy: { reviewedAt: 'desc' },
            take: 1,
          })
        : Promise.resolve<ThesisStudentRequest[]>([]),
      this.prisma.plagiarismCheckRequest.findMany({
        where: {
          thesisStudentId: student.id,
          status: { not: 'Menunggu' },
          reviewedAt: { gte: windowStart },
        },
        orderBy: { reviewedAt: 'desc' },
        take: 8,
      }),
      // FeedbackReport keys off studentEmail (a plain string, not a
      // relation to ThesisStudent) — the same identity the report was
      // filed under when the student submitted it.
      student.email
        ? this.prisma.feedbackReport.findMany({
            where: {
              studentEmail: student.email,
              status: { not: 'Baru' },
              reviewedAt: { gte: windowStart },
            },
            orderBy: { reviewedAt: 'desc' },
            take: 8,
          })
        : Promise.resolve([]),
      this.prisma.thesisDocument.findMany({
        where: {
          thesisStudentId: student.id,
          status: { not: 'Menunggu' },
          reviewedAt: { gte: windowStart },
        },
        orderBy: { reviewedAt: 'desc' },
        take: 8,
      }),
      this.prisma.scheduleAvailabilityNotification.findMany({
        where: {
          date: {
            gte: todayUtcMidnight,
            lte: new Date(Date.now() + 7 * DAY_MS),
          },
        },
        include: { scheduleActivity: { include: { exceptions: true } } },
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        take: 8,
      }),
      this.prisma.announcementRecipient.findMany({
        where: {
          thesisStudentId: student.id,
          announcement: {
            createdAt: {
              gte: new Date(Date.now() - ANNOUNCEMENT_WINDOW_DAYS * DAY_MS),
            },
          },
        },
        include: { announcement: true },
        orderBy: { announcement: { createdAt: 'desc' } },
        take: 8,
      }),
      this.prisma.progressRevisionRequest.findMany({
        where: {
          thesisStudentId: student.id,
          status: { in: ['Disetujui', 'Ditolak'] },
          reviewedAt: { gte: windowStart },
        },
        include: { progress: { select: { date: true } } },
        orderBy: { reviewedAt: 'desc' },
        take: 8,
      }),
      this.prisma.thesisApprovalLetter.findMany({
        where: {
          thesisStudentId: student.id,
          status: { not: 'Menunggu' },
          reviewedAt: { gte: windowStart },
        },
        orderBy: { reviewedAt: 'desc' },
        take: 8,
      }),
      // The 48h and 27h "fill your riwayat" reminders, one bell item each.
      this.prisma.scheduleBooking.findMany({
        where: {
          thesisStudentId: student.id,
          noShowAt: null,
          fillReminder48SentAt: { gte: windowStart },
        },
        include: { scheduleActivity: { include: { exceptions: true } } },
        orderBy: { fillReminder48SentAt: 'desc' },
        take: 8,
      }),
      this.prisma.scheduleBooking.findMany({
        where: {
          thesisStudentId: student.id,
          noShowAt: null,
          fillReminder27SentAt: { gte: windowStart },
        },
        include: { scheduleActivity: { include: { exceptions: true } } },
        orderBy: { fillReminder27SentAt: 'desc' },
        take: 8,
      }),
      // Active upcoming booked sessions still needing riwayat (target tenggat waktu).
      this.prisma.scheduleBooking.findMany({
        where: {
          thesisStudentId: student.id,
          noShowAt: null,
          cancelledAt: null,
          fillReminder48SentAt: null,
          fillReminder27SentAt: null,
          date: { gte: todayUtcMidnight },
          scheduleActivity: { category: 'Bimbingan' },
        },
        include: { scheduleActivity: { include: { exceptions: true } } },
        orderBy: { date: 'asc' },
        take: 8,
      }),
      this.prisma.thesisProgress.findMany({
        where: {
          thesisStudentId: student.id,
          cancelledAt: null,
          date: { gte: todayUtcMidnight },
        },
        select: { date: true },
      }),
    ]);

    // Scanned separately (full history, oldest-first) because flagging a
    // new-device/new-location login requires comparing against everything
    // seen before it, not just a windowed slice.
    const suspiciousLoginCutoff = new Date(
      Date.now() - SUSPICIOUS_LOGIN_WINDOW_DAYS * DAY_MS,
    );
    const securityEvents = student.email
      ? await this.prisma.userSecurityEvent.findMany({
          where: { email: student.email },
          orderBy: { createdAt: 'asc' },
        })
      : [];
    const suspiciousLogins = flagLoginAnomalies(securityEvents).filter(
      (event) =>
        event.type === 'login_success' &&
        !event.isFirstLogin &&
        (event.newDevice || event.newLocation) &&
        event.createdAt >= suspiciousLoginCutoff,
    );

    const noActivityItems =
      student.lastNoActivityReminderAt &&
      student.lastNoActivityReminderAt >= windowStart
        ? [
            {
              id: `no-activity-${student.id}`,
              kind: 'no_activity' as const,
              title: copy.noActivityTitle,
              message: copy.noActivityMessage,
              occurredAt: student.lastNoActivityReminderAt.toISOString(),
              link: '/dashboard-mahasiswa/jadwal',
            },
          ]
        : [];

    // Where the riwayat is due for a booking: 24 hours before its session
    // (exceptions can move the start time of a single date).
    const deadlineMessage = (booking: (typeof firstFillReminders)[number]) => {
      const day = booking.date.toISOString().slice(0, 10);
      const exception = booking.scheduleActivity.exceptions.find(
        (item) => item.date.toISOString().slice(0, 10) === day,
      );
      const due = fillDeadline(
        booking,
        sessionInstant(
          booking.date,
          exception?.startTime ?? booking.scheduleActivity.startTime,
        ),
      );
      return `${booking.scheduleActivity.title} · ${day} · ${copy.fillDeadline} ${formatDateTimeWib(due, locale)} WIB`;
    };
    const block = activeBlock(student);
    const blockItems = block
      ? [
          {
            id: `bimbingan-block-${student.id}`,
            kind: 'bimbingan_blocked' as const,
            title:
              block.kind === 'permanent'
                ? copy.blockedPermanent
                : copy.blockedTemporary,
            message:
              block.kind === 'permanent'
                ? copy.blockedPermanentMessage
                : `${copy.blockedUntil} ${formatDateTimeWib(block.until, locale)} WIB`,
            occurredAt: block.since.toISOString(),
            link: '/dashboard-mahasiswa/jadwal',
          },
        ]
      : [];
    const unblockItems =
      student.bimbinganUnblockedAt &&
      student.bimbinganUnblockedAt >= windowStart
        ? [
            {
              id: `bimbingan-unblock-${student.id}`,
              kind: 'bimbingan_unblocked' as const,
              title: copy.unblocked,
              message: copy.unblockedMessage,
              occurredAt: student.bimbinganUnblockedAt.toISOString(),
              link: '/dashboard-mahasiswa/jadwal',
            },
          ]
        : [];

    const filledDateSet = new Set(
      filledProgressRows
        .map((row) => (row.date ? dateLabel(row.date) : null))
        .filter((value): value is string => value !== null),
    );
    const nowMs = Date.now();
    const activeTargetDeadlineItems = activeUpcomingBookings.flatMap(
      (booking) => {
        const day = dateLabel(booking.date);
        if (filledDateSet.has(day)) return [];
        const activity = booking.scheduleActivity;
        const exceptions = activity?.exceptions ?? [];
        const exception = exceptions.find(
          (item) => dateLabel(item.date) === day,
        );
        if (exception?.cancelled) return [];
        const dosenAdded = Boolean(
          booking.addedByDosenAt || booking.extraFillUntil,
        );
        const startTime = exception?.startTime ?? activity?.startTime;
        const endTime = exception?.endTime ?? activity?.endTime;
        if (!startTime) return [];
        const due = dosenAdded
          ? (booking.lateFillUntil ??
            booking.extraFillUntil ??
            (endTime
              ? new Date(
                  sessionInstant(booking.date, endTime).getTime() + DAY_MS,
                )
              : null))
          : fillDeadline(booking, sessionInstant(booking.date, startTime));
        if (!due || nowMs >= due.getTime()) return [];
        const deadlineHours = booking.fillDeadlineHours ?? FILL_DEADLINE_HOURS;
        const deadlineText = dosenAdded
          ? `${copy.fillDeadline} ${formatDateTimeWib(due, locale)} WIB`
          : `${copy.fillDeadline} ${formatDateTimeWib(due, locale)} WIB (H-${deadlineHours}j)`;
        return [
          {
            id: `fill-target-${booking.id}`,
            kind: 'fill_reminder' as const,
            title: copy.fillDeadlineTarget,
            message: `${activity.title} · ${day} · ${deadlineText}`,
            occurredAt: (booking.createdAt ?? new Date()).toISOString(),
            link: '/dashboard-mahasiswa/riwayat',
          },
        ];
      },
    );

    const availabilityItems = upcomingScheduleNotifications.map(
      (notification) => {
        const day = dateLabel(notification.date);
        const activity = notification.scheduleActivity;
        const exception = activity?.exceptions?.find(
          (item) => dateLabel(item.date) === day,
        );
        const deadlineHours =
          exception?.fillDeadlineHours ??
          activity?.fillDeadlineHours ??
          FILL_DEADLINE_HOURS;
        const sessionStart = sessionInstant(
          notification.date,
          notification.startTime,
        );
        const due = new Date(sessionStart.getTime() - deadlineHours * HOUR_MS);
        return {
          id: `schedule-available-${notification.id}`,
          kind: 'schedule_available' as const,
          title: copy.scheduleAvailable,
          message: `${notification.title} · ${day} · ${notification.startTime}-${notification.endTime} · ${copy.quota} ${notification.quota} · ${copy.fillDeadline} ${formatDateTimeWib(due, locale)} WIB (H-${deadlineHours}j)`,
          occurredAt: notification.createdAt.toISOString(),
          link: '/dashboard-mahasiswa/jadwal',
        };
      },
    );

    const sessionReminderItems = sessionReminderBookings.flatMap((booking) => {
      const day = dateLabel(booking.date);
      const activity = booking.scheduleActivity;
      const exception = activity?.exceptions?.find(
        (item) => dateLabel(item.date) === day,
      );
      const startTime = exception?.startTime ?? activity?.startTime;
      const endTime = exception?.endTime ?? activity?.endTime;
      const timeLabel = startTime && endTime ? ` ${startTime}-${endTime}` : '';
      const sentStages =
        booking.sessionRemindersSent != null
          ? (parseSessionReminderHours(booking.sessionRemindersSent) ?? [])
          : [];
      if (sentStages.length === 0) {
        return [
          {
            id: `session-${booking.id}`,
            kind: 'session_reminder' as const,
            title: copy.sessionReminder,
            message: `${activity.title} · ${day}${timeLabel}`,
            occurredAt: booking.filledReminderSentAt!.toISOString(),
            link: '/dashboard-mahasiswa/jadwal',
          },
        ];
      }
      return sentStages.map((hours) => ({
        id: `session-${booking.id}-h${hours}`,
        kind: 'session_reminder' as const,
        title: copy.sessionReminder,
        message: `${activity.title} · ${day}${timeLabel} · ${copy.hoursLeft(hours)}`,
        occurredAt: booking.filledReminderSentAt!.toISOString(),
        link: '/dashboard-mahasiswa/jadwal',
      }));
    });

    const items = [
      ...blockItems,
      ...unblockItems,
      ...activeTargetDeadlineItems,
      ...firstFillReminders.map((booking) => ({
        id: `fill48-${booking.id}`,
        kind: 'fill_reminder' as const,
        title: copy.fillReminder,
        message: deadlineMessage(booking),
        occurredAt: booking.fillReminder48SentAt!.toISOString(),
        link: '/dashboard-mahasiswa/riwayat',
      })),
      ...secondFillReminders.map((booking) => ({
        id: `fill27-${booking.id}`,
        kind: 'fill_reminder' as const,
        title: copy.fillReminder,
        message: deadlineMessage(booking),
        occurredAt: booking.fillReminder27SentAt!.toISOString(),
        link: '/dashboard-mahasiswa/riwayat',
      })),
      ...reviewedProgress.map((entry) => ({
        id: `progress-${entry.id}`,
        kind: 'progress_reviewed' as const,
        title: `${copy.progressReviewed} · ${status(entry.status)}`,
        message: entry.dosenNotes,
        occurredAt: entry.updatedAt.toISOString(),
        link: '/dashboard-mahasiswa/riwayat',
      })),
      ...noActivityItems,
      ...availabilityItems,
      ...cancelledBookings.map((booking) => ({
        id: `cancelled-${booking.id}`,
        kind: 'booking_cancelled' as const,
        title: copy.bookingCancelled,
        message: `${booking.scheduleActivity.title} · ${dateLabel(booking.date)}`,
        occurredAt: booking.noShowAt!.toISOString(),
        link: '/dashboard-mahasiswa/jadwal',
      })),
      ...fillReminderBookings.map((booking) => ({
        id: `fill-${booking.id}`,
        kind: 'fill_reminder' as const,
        title: copy.fillReminder,
        message: `${booking.scheduleActivity.title} · ${dateLabel(booking.date)}`,
        occurredAt: booking.unfilledReminderSentAt!.toISOString(),
        link: '/dashboard-mahasiswa/riwayat',
      })),
      ...sessionReminderItems,
      ...approvedRequests.map((request) => ({
        id: `request-approved-${request.id}`,
        kind: 'registration_approved' as const,
        title: copy.registrationApproved,
        message: copy.registrationApprovedMessage,
        occurredAt: request.reviewedAt!.toISOString(),
        link: '/dashboard-mahasiswa',
      })),
      ...reviewedPlagiarism.map((check) => ({
        id: `plagiarism-${check.id}`,
        kind: 'plagiarism_reviewed' as const,
        title: `${copy.plagiarismReviewed} · ${status(check.status)}`,
        message: check.dosenNotes,
        occurredAt: check.reviewedAt!.toISOString(),
        link: '/dashboard-mahasiswa/plagiarisme',
      })),
      ...reviewedFeedbackReports.map(
        (report: {
          id: string;
          type: string;
          status: string;
          message: string;
          reviewedAt: Date | null;
        }) => ({
          id: `feedback-${report.id}`,
          kind: 'feedback_status_changed' as const,
          title: `${copy.report} ${feedbackTypeLabel(report.type, locale)} · ${status(report.status)}`,
          message:
            report.message.length > 120
              ? `${report.message.slice(0, 120)}…`
              : report.message,
          occurredAt: report.reviewedAt!.toISOString(),
          link: '/dashboard-mahasiswa/lapor',
        }),
      ),
      ...announcementRecipients.map(({ announcement }) => ({
        id: `announcement-${announcement.id}`,
        kind: 'announcement' as const,
        title: announcement.urgent
          ? `${copy.urgentPrefix} · ${announcement.title}`
          : announcement.title,
        message: (() => {
          const plain = stripEmphasis(announcement.body);
          return plain.length > 200 ? `${plain.slice(0, 200)}…` : plain;
        })(),
        occurredAt: announcement.createdAt.toISOString(),
        link: '/dashboard-mahasiswa',
      })),
      ...decidedRevisions.map((revision) => ({
        id: `revision-${revision.id}`,
        kind: 'revision_decided' as const,
        title: `${copy.revisionDecided} · ${status(revision.status)}`,
        message: revision.dosenNotes ?? dateLabel(revision.progress.date),
        occurredAt: revision.reviewedAt!.toISOString(),
        link: '/dashboard-mahasiswa/riwayat',
      })),
      ...reviewedDocuments.map(
        (document: {
          id: string;
          category: string;
          status: string;
          dosenNotes: string | null;
          reviewedAt: Date | null;
        }) => ({
          id: `document-${document.id}`,
          kind: 'document_reviewed' as const,
          title: `${copy.document} ${categoryLabel(document.category, locale)} · ${status(document.status)}`,
          message: document.dosenNotes,
          occurredAt: document.reviewedAt!.toISOString(),
          link: '/dashboard-mahasiswa/dokumen',
        }),
      ),
      ...reviewedApprovalLetters.map((letter) => ({
        id: `approval-letter-${letter.id}`,
        kind: 'approval_letter_reviewed' as const,
        title: `${copy.approvalLetterReviewed} · ${status(letter.status)}`,
        message: letter.reviewNote,
        occurredAt: letter.reviewedAt!.toISOString(),
        link: `/dashboard-mahasiswa/logbook/persetujuan/${letter.type}`,
      })),
      ...suspiciousLogins.map((event) => {
        const device = event.userAgent
          ? describeUserAgent(event.userAgent)
          : null;
        const place = [event.city, event.country].filter(Boolean).join(', ');
        return {
          id: `security-${event.id}`,
          kind: 'suspicious_login' as const,
          title: copy.suspiciousLogin,
          message:
            [device && `${device.browser} · ${device.os}`, place || null]
              .filter(Boolean)
              .join(' · ') || null,
          occurredAt: event.createdAt.toISOString(),
          link: '/dashboard-mahasiswa/pengaturan/riwayat-keamanan',
        };
      }),
    ].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

    return { count: items.length, items };
  }

  /** The supervisor's announcements addressed to this student, newest first. */
  async getMyAnnouncements(email: string) {
    const student = await this.findByEmail(email);
    const rows = await this.prisma.announcementRecipient.findMany({
      where: { thesisStudentId: student.id },
      include: { announcement: true },
      orderBy: { announcement: { createdAt: 'desc' } },
      take: 10,
    });
    return rows.map(({ announcement }) => ({
      id: announcement.id,
      title: announcement.title,
      body: announcement.body,
      urgent: announcement.urgent,
      createdAt: announcement.createdAt.toISOString(),
    }));
  }

  /**
   * Shared by getDashboardSummary (7-day window) and getAllBookings
   * (unbounded) — turns raw bookings + progress + documents into the
   * "Urutan"/"Topik"/"Bab"/"Riwayat" row shape the Bimbingan schedule
   * tables render, including registration order among students sharing
   * the same slot (activity + date): first to self-book is #1, mirroring
   * the "Urutan" column students see on their own Jadwal Tersedia table.
   */
  private buildScheduleItems(
    bookings: {
      id: string;
      date: Date;
      thesisStudentId: string;
      scheduleActivityId: string;
      createdAt: Date;
      seatModeChangedAt: Date | null;
      cancelledAt: Date | null;
      noShowAt: Date | null;
      cancelledReason: string | null;
      addedByDosenAt: Date | null;
      seatMode: string | null;
      fillDeadlineHours?: number;
      fillReminderHours?: number | null;
      thesisStudent: {
        name: string | null;
        nim: string;
        scheme: string | null;
      };
      scheduleActivity: {
        bimbinganMode: string | null;
        startTime: string;
        endTime: string;
        quota: number | null;
        asyncQuota: number | null;
        isManual?: boolean;
        exceptions: {
          date: Date;
          startTime: string | null;
          endTime: string | null;
          quota: number | null;
          asyncQuota: number | null;
        }[];
      };
    }[],
    allProgress: {
      id: string;
      thesisStudentId: string;
      date: Date;
      notes: string | null;
    }[],
    allDocuments: { thesisProgressId: string | null; category: string }[],
  ) {
    const displayName = (student: { name: string | null; nim: string }) =>
      student.name || student.nim;

    const progressByStudent = new Map<string, typeof allProgress>();
    for (const entry of allProgress) {
      const list = progressByStudent.get(entry.thesisStudentId) ?? [];
      list.push(entry);
      progressByStudent.set(entry.thesisStudentId, list);
    }
    const documentsByProgressId = new Map<string, typeof allDocuments>();
    for (const document of allDocuments) {
      if (!document.thesisProgressId) continue;
      const list = documentsByProgressId.get(document.thesisProgressId) ?? [];
      list.push(document);
      documentsByProgressId.set(document.thesisProgressId, list);
    }

    // Registration order counts active seats only: a cancelled, auto-cancelled
    // or dosen-added session gives up (or never had) its place. A hybrid slot
    // is numbered per seat mode, any other slot as one list. A hybrid seat
    // ranks by when it took its current mode (seatModeChangedAt, else
    // createdAt), then id.
    const orderByBookingId = new Map<string, number>();
    const slotGroups = new Map<string, typeof bookings>();
    const extraCountBySlotKey = new Map<string, number>();
    for (const booking of bookings) {
      const mode = bookingSeatMode(
        booking.scheduleActivity.bimbinganMode,
        booking.seatMode,
      );
      const key = `${booking.scheduleActivityId}_${booking.date.getTime()}_${mode}`;
      if (isLiveExtraSeat(booking)) {
        extraCountBySlotKey.set(key, (extraCountBySlotKey.get(key) ?? 0) + 1);
      }
      if (!isActiveSeat(booking)) continue;
      const list = slotGroups.get(key) ?? [];
      list.push(booking);
      slotGroups.set(key, list);
    }
    for (const group of slotGroups.values()) {
      group
        .slice()
        .sort(
          (a, b) =>
            seatTakenAt(a.scheduleActivity.bimbinganMode, a).getTime() -
              seatTakenAt(b.scheduleActivity.bimbinganMode, b).getTime() ||
            (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
        )
        .forEach((booking, index) =>
          orderByBookingId.set(booking.id, index + 1),
        );
    }

    return bookings
      .map((booking) => {
        const activity = booking.scheduleActivity;
        const exception = activity.exceptions.find(
          (item) => item.date.getTime() === booking.date.getTime(),
        );
        // The progress entry for this exact booked date, if the student has
        // filled it in — not just their most recent one, so "topic"/"Bab"
        // and the submitted flag actually describe this session.
        const sessionProgress = progressByStudent
          .get(booking.thesisStudentId)
          ?.find((entry) => entry.date.getTime() === booking.date.getTime());
        const chapterDocument = sessionProgress
          ? documentsByProgressId.get(sessionProgress.id)?.[0]
          : undefined;
        const mode = bookingSeatMode(activity.bimbinganMode, booking.seatMode);
        const baseQuotas = effectiveQuotas(activity, exception);
        const slotKey = `${booking.scheduleActivityId}_${booking.date.getTime()}_${mode}`;
        const liveExtraCount = extraCountBySlotKey.get(slotKey) ?? 0;
        const quotas = effectiveQuotasWithExtra(
          baseQuotas,
          {
            luring: mode === 'async' ? 0 : liveExtraCount,
            async: mode === 'async' ? liveExtraCount : 0,
          },
          activity.bimbinganMode,
        );
        return {
          bookingId: booking.id,
          activityId: booking.scheduleActivityId,
          studentId: booking.thesisStudentId,
          date: booking.date.toISOString().slice(0, 10),
          startTime: exception?.startTime ?? activity.startTime,
          endTime: exception?.endTime ?? activity.endTime,
          studentName: displayName(booking.thesisStudent),
          studentScheme: booking.thesisStudent.scheme,
          topic: sessionProgress?.notes || null,
          chapter: chapterDocument?.category ?? null,
          progressSubmitted: Boolean(sessionProgress),
          bimbinganMode: activity.bimbinganMode,
          seatMode: mode,
          order: orderByBookingId.get(booking.id) ?? 0,
          cancelled: Boolean(booking.cancelledAt),
          noShow: Boolean(booking.noShowAt),
          extra: Boolean(booking.addedByDosenAt),
          // A one-off session the dosen recorded by hand ("Catat bimbingan
          // manual"); the panels label it "Manual".
          manual: Boolean(activity.isManual),
          cancelledReason: booking.cancelledReason,
          quota: mode === 'async' ? quotas.async : quotas.luring,
          fillDeadlineHours: booking.fillDeadlineHours ?? 24,
          fillReminderHours: booking.fillReminderHours ?? null,
        };
      })
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.startTime.localeCompare(b.startTime),
      );
  }

  /**
   * Shared by getDashboardSummary (top 10) and getAllActivity (larger feed)
   * — merges progress entries, document uploads, and booking creations into
   * one reverse-chronological timeline of "who did what, when".
   */
  private buildActivityFeed(
    studentsById: Map<string, { name: string | null; nim: string }>,
    allProgress: {
      thesisStudentId: string;
      status: string;
      notes: string | null;
      createdAt: Date;
    }[],
    allDocuments: {
      thesisStudentId: string;
      category: string;
      title: string | null;
      createdAt: Date;
    }[],
    bookings: {
      thesisStudent: { name: string | null; nim: string };
      createdAt: Date;
    }[],
    limit: number,
  ) {
    const displayName = (student: { name: string | null; nim: string }) =>
      student.name || student.nim;

    type ActivityItem = {
      type: 'progress' | 'completed' | 'document' | 'booking';
      studentName: string;
      message: string;
      at: Date;
    };
    const activity: ActivityItem[] = [];
    for (const entry of allProgress.slice(0, limit)) {
      const student = studentsById.get(entry.thesisStudentId);
      if (!student) continue;
      activity.push({
        type: entry.status === 'Disetujui' ? 'completed' : 'progress',
        studentName: displayName(student),
        message: entry.notes
          ? `Mencatat progress: ${entry.notes}`
          : 'Mencatat progress bimbingan',
        at: entry.createdAt,
      });
    }
    for (const document of allDocuments.slice(0, limit)) {
      const student = studentsById.get(document.thesisStudentId);
      if (!student) continue;
      activity.push({
        type: 'document',
        studentName: displayName(student),
        message: `Menambahkan dokumen ${document.category}${document.title ? ` - ${document.title}` : ''}`,
        at: document.createdAt,
      });
    }
    for (const booking of bookings.slice(0, limit)) {
      activity.push({
        type: 'booking',
        studentName: displayName(booking.thesisStudent),
        message: 'Memesan jadwal bimbingan',
        at: booking.createdAt,
      });
    }
    activity.sort((a, b) => b.at.getTime() - a.at.getTime());
    return activity.slice(0, limit);
  }

  /**
   * Full recent-activity feed for the "Lihat Semua Aktivitas" admin page —
   * same shape as the dashboard's `recentActivity`, just not capped to 10.
   */
  async getAllActivity() {
    const limit = 300;
    const [students, allProgress, allDocuments, bookings] = await Promise.all([
      this.prisma.thesisStudent.findMany(),
      this.prisma.thesisProgress.findMany({
        where: { cancelledAt: null },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.thesisDocument.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.scheduleBooking.findMany({
        include: { thesisStudent: true },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
    ]);
    const studentsById = new Map(
      students.map((student) => [student.id, student]),
    );
    return this.buildActivityFeed(
      studentsById,
      allProgress,
      allDocuments,
      bookings,
      limit,
    );
  }

  /**
   * Every bimbingan booking ever made (past and future), for the "Lihat
   * Semua Jadwal Bimbingan" admin page — same row shape as the dashboard's
   * `weekSchedule`, just without the 7-day window. Optional `from` / `to`
   * (YYYY-MM-DD, inclusive) filter `ScheduleBooking.date` when provided.
   */
  async getAllBookings(from?: string, to?: string) {
    if (from !== undefined && !isCalendarDate(from)) {
      throw new BadRequestException('Tanggal awal tidak valid.');
    }
    if (to !== undefined && !isCalendarDate(to)) {
      throw new BadRequestException('Tanggal akhir tidak valid.');
    }
    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (from) dateFilter.gte = new Date(`${from}T00:00:00.000Z`);
    if (to) dateFilter.lte = new Date(`${to}T00:00:00.000Z`);
    if (dateFilter.gte && dateFilter.lte && dateFilter.gte > dateFilter.lte) {
      throw new BadRequestException(
        'Tanggal akhir harus sama atau setelah tanggal awal.',
      );
    }

    const [bookings, allProgress, allDocuments] = await Promise.all([
      this.prisma.scheduleBooking.findMany({
        where: Object.keys(dateFilter).length
          ? { date: dateFilter }
          : undefined,
        include: {
          thesisStudent: true,
          scheduleActivity: { include: { exceptions: true } },
        },
      }),
      // A cancelled session's riwayat is not progress ('Sudah' in the table).
      this.prisma.thesisProgress.findMany({ where: { cancelledAt: null } }),
      this.prisma.thesisDocument.findMany(),
    ]);
    return this.buildScheduleItems(bookings, allProgress, allDocuments);
  }

  /**
   * Admin dashboard aggregate: everything the "Bimbingan" overview page
   * needs in one call, computed from data that already exists (no fields
   * invented for this view). Phase/progress is derived from two real
   * signals — how many bimbingan sessions are on record, and the highest
   * thesis chapter a student has an uploaded document for (Bab I..V) —
   * rather than a single opaque score.
   */
  async getDashboardSummary() {
    const now = new Date();
    // A rolling 7-day window from today — not the calendar (Mon-Sun) week,
    // which would go blank on a Sunday even with a full week of bookings
    // starting the very next day. A date that's already passed has no
    // reason to still occupy this widget, and the range recomputes fresh on
    // every call, so it naturally advances day by day on its own.
    const todayMidnight = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const weekEnd = new Date(todayMidnight.getTime() + 7 * DAY_MS);

    const [students, allProgress, allDocuments, weekBookings, recentBookings] =
      await Promise.all([
        this.prisma.thesisStudent.findMany({ orderBy: { order: 'asc' } }),
        this.prisma.thesisProgress.findMany({
          where: { cancelledAt: null },
          orderBy: { date: 'desc' },
        }),
        this.prisma.thesisDocument.findMany({ orderBy: { createdAt: 'desc' } }),
        this.prisma.scheduleBooking.findMany({
          where: { date: { gte: todayMidnight, lt: weekEnd } },
          include: {
            thesisStudent: true,
            scheduleActivity: { include: { exceptions: true } },
          },
        }),
        this.prisma.scheduleBooking.findMany({
          include: { thesisStudent: true },
          orderBy: { createdAt: 'desc' },
          take: 10,
        }),
      ]);

    const displayName = (student: { name: string | null; nim: string }) =>
      student.name || student.nim;
    const studentsById = new Map(
      students.map((student) => [student.id, student]),
    );

    const progressByStudent = new Map<string, typeof allProgress>();
    for (const entry of allProgress) {
      const list = progressByStudent.get(entry.thesisStudentId) ?? [];
      list.push(entry);
      progressByStudent.set(entry.thesisStudentId, list);
    }
    const documentsByStudent = new Map<string, typeof allDocuments>();
    const documentsByProgressId = new Map<string, typeof allDocuments>();
    for (const document of allDocuments) {
      const list = documentsByStudent.get(document.thesisStudentId) ?? [];
      list.push(document);
      documentsByStudent.set(document.thesisStudentId, list);

      if (document.thesisProgressId) {
        const byProgress =
          documentsByProgressId.get(document.thesisProgressId) ?? [];
        byProgress.push(document);
        documentsByProgressId.set(document.thesisProgressId, byProgress);
      }
    }

    const weekSchedule = this.buildScheduleItems(
      weekBookings,
      allProgress,
      allDocuments,
    );

    const followUp: {
      studentId: string;
      studentName: string;
      status: string;
      note: string;
    }[] = [];
    const progress: {
      studentId: string;
      studentName: string;
      phase: string | null;
      bimbinganCount: number;
      percent: number;
      stageLabel: string;
    }[] = [];
    let readyForDefenseCount = 0;
    let readyForProposalCount = 0;
    const stageCounts = new Map<string, number>();

    for (const student of students) {
      const entries = progressByStudent.get(student.id) ?? [];
      const documents = documentsByStudent.get(student.id) ?? [];
      const insight = this.computeStudentInsight(
        student,
        entries,
        documents,
        now,
      );

      if (insight.percent >= 100) readyForDefenseCount += 1;
      if (insight.stageLabel === 'Siap Seminar Proposal')
        readyForProposalCount += 1;
      stageCounts.set(
        insight.stageLabel,
        (stageCounts.get(insight.stageLabel) ?? 0) + 1,
      );

      progress.push({
        studentId: student.id,
        studentName: displayName(student),
        phase: insight.phase,
        bimbinganCount: insight.bimbinganCount,
        percent: insight.percent,
        stageLabel: insight.stageLabel,
      });

      if (insight.attentionStatus) {
        followUp.push({
          studentId: student.id,
          studentName: displayName(student),
          status: insight.attentionStatus,
          note: insight.attentionNote!,
        });
      }
    }

    progress.sort(
      (a, b) => b.bimbinganCount - a.bimbinganCount || b.percent - a.percent,
    );

    const activity = this.buildActivityFeed(
      studentsById,
      allProgress,
      allDocuments,
      recentBookings,
      10,
    );

    const progressByStage = STAGE_ORDER.map((stage) => ({
      stage,
      count: stageCounts.get(stage) ?? 0,
    }));

    // Reviewed ("selesai") vs still awaiting a lecturer's call ("menunggu")
    // bimbingan sessions per month, for the last MONTHLY_ACTIVITY_MONTHS
    // months including the current one.
    const monthKey = (date: Date) =>
      `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    const monthlyBuckets = new Map<
      string,
      { selesai: number; menunggu: number }
    >();
    for (let i = MONTHLY_ACTIVITY_MONTHS - 1; i >= 0; i--) {
      const monthDate = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1),
      );
      monthlyBuckets.set(monthKey(monthDate), { selesai: 0, menunggu: 0 });
    }
    for (const entry of allProgress) {
      const bucket = monthlyBuckets.get(monthKey(entry.date));
      if (!bucket) continue;
      if (entry.status === 'Menunggu') bucket.menunggu += 1;
      else bucket.selesai += 1;
    }
    const monthlyActivity = [...monthlyBuckets.entries()].map(
      ([key, counts]) => ({
        month: key,
        label: MONTH_LABELS[Number(key.split('-')[1]) - 1],
        ...counts,
      }),
    );

    const newDocumentsCount = allDocuments.filter(
      (document) =>
        now.getTime() - document.createdAt.getTime() <=
        NEW_DOCUMENT_WINDOW_DAYS * DAY_MS,
    ).length;

    const recentDocuments = allDocuments.slice(0, 8).map((document) => {
      const student = studentsById.get(document.thesisStudentId);
      return {
        studentName: student ? displayName(student) : '-',
        category: document.category,
        title: document.title,
        driveLink: document.driveLink,
        date: document.createdAt,
      };
    });

    return {
      totalStudents: students.length,
      weekScheduleCount: weekSchedule.length,
      followUpCount: followUp.length,
      newDocumentsCount,
      readyForDefenseCount,
      readyForProposalCount,
      weekSchedule,
      followUp: followUp.slice(0, 10),
      recentActivity: activity,
      progress: progress.slice(0, 8),
      recentDocuments,
      monthlyActivity,
      progressByStage,
    };
  }
}
