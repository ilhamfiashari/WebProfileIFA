import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type {
  ScheduleActivity,
  ScheduleBooking,
  ScheduleException,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ThesisNotificationMailer } from '../thesis-students/thesis-notification-mailer';
import {
  FINISHED_STATUS,
  ThesisStudentsService,
} from '../thesis-students/thesis-students.service';
import { CreateScheduleActivityDto } from './dto/create-schedule-activity.dto';
import { CreateScheduleBookingDto } from './dto/create-schedule-booking.dto';
import { CreateScheduleExceptionDto } from './dto/create-schedule-exception.dto';
import { UpdateScheduleActivityDto } from './dto/update-schedule-activity.dto';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const SELF_BOOK_WINDOW_DAYS = 7;
// How many days ahead the missing-quota reminder checks — "H-2" per the
// admin's own request, so a Bimbingan slot with no quota set still has 2
// days of runway to get fixed before students would expect to book it.
const MISSING_QUOTA_LOOKAHEAD_DAYS = 2;
// A student gets at most this many self-booked slots within the same
// Monday-Sunday week — counts every row that still exists (active or
// no-show), so a self-cancelled slot (deleted outright) frees the quota
// back up but an auto-cancelled no-show does not.
const SELF_BOOK_WEEKLY_LIMIT = 2;
// If no riwayat has been submitted for the date by this many hours before
// the session's start, the booking is auto-cancelled and that date is
// locked out from further self-booking/progress for this student.
const NO_SHOW_DEADLINE_HOURS = 1;
// How long before the session the "you haven't filled riwayat yet" email
// goes out — strictly before NO_SHOW_DEADLINE_HOURS, so a student who reads
// it still has a full hour of runway before the auto-cancel deadline hits.
const FILL_REMINDER_HOURS = 2;

type ScheduleOccurrence = {
  id: string;
  activityId: string;
  title: string;
  category: string;
  className: string | null;
  location: string | null;
  start: string;
  end: string;
  allDay: false;
  quota: number | null;
  bookedCount: number;
  bimbinganMode: string | null;
};

export function dateAtUtcMidnight(value: string | Date) {
  const dateKey =
    typeof value === 'string'
      ? value.slice(0, 10)
      : value.toISOString().slice(0, 10);
  return new Date(`${dateKey}T00:00:00.000Z`);
}

export function isoDayOfWeek(date: Date) {
  return date.getUTCDay() === 0 ? 7 : date.getUTCDay();
}

export function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function effectiveQuota(
  activity: Pick<ScheduleActivity, 'quota'>,
  exception: Pick<ScheduleException, 'quota'> | undefined,
) {
  return exception?.quota ?? activity.quota;
}

function effectiveStartTime(
  activity: Pick<ScheduleActivity, 'startTime'>,
  exception: Pick<ScheduleException, 'startTime'> | undefined,
) {
  return exception?.startTime ?? activity.startTime;
}

/** The occurrence's real wall-clock start, as a UTC instant — bookings
 * store the calendar date at UTC midnight, but the activity's time-of-day
 * is a WIB (+07:00) wall-clock string, so the two must be combined here
 * rather than compared separately. */
function occurrenceStartInstant(day: Date, startTime: string) {
  return new Date(`${dateKey(day)}T${startTime}:00+07:00`);
}

/** Monday 00:00 (UTC) through the following Monday 00:00 (UTC, exclusive)
 * containing `day` — `day` is already normalized to UTC midnight. */
function weekRange(day: Date) {
  const dow = isoDayOfWeek(day);
  const start = new Date(day.getTime() - (dow - 1) * DAY_MS);
  const end = new Date(start.getTime() + 7 * DAY_MS);
  return { start, end };
}

@Injectable()
export class ScheduleActivitiesService {
  private readonly logger = new Logger(ScheduleActivitiesService.name);

  constructor(
    private prisma: PrismaService,
    private mailer: ThesisNotificationMailer,
    private thesisStudentsService: ThesisStudentsService,
  ) {}

  // 09:00 WIB daily (WIB = UTC+7, so 02:00 UTC).
  @Cron('0 2 * * *')
  async remindMissingQuota() {
    try {
      const sent = await this.checkAndSendMissingQuotaReminder();
      if (sent) {
        this.logger.log(
          'Sent missing-quota reminder for an H-2 Bimbingan slot.',
        );
      }
    } catch (error) {
      this.logger.error(
        'Failed to run missing-quota reminder sweep',
        error as Error,
      );
    }
  }

  /** Read-only counterpart to checkAndSendMissingQuotaReminder, for the
   * admin notification bell — same H-2 Bimbingan/no-quota condition,
   * without sending anything or requiring the daily cron to have actually
   * fired yet. */
  async getMissingQuotaAlerts() {
    const now = new Date();
    const todayMidnight = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const targetDate = new Date(
      todayMidnight.getTime() + MISSING_QUOTA_LOOKAHEAD_DAYS * DAY_MS,
    );
    const targetDateKey = dateKey(targetDate);
    const rangeEnd = new Date(targetDate.getTime() + DAY_MS);

    const occurrences = await this.findPublishedOccurrences(
      targetDateKey,
      dateKey(rangeEnd),
    );
    return occurrences
      .filter((event) => event.category === 'Bimbingan' && event.quota === null)
      .map((event) => ({
        id: event.id,
        title: event.title,
        date: targetDateKey,
        startTime: event.start.slice(11, 16),
        endTime: event.end.slice(11, 16),
      }));
  }

  /** If any Bimbingan occurrence exactly MISSING_QUOTA_LOOKAHEAD_DAYS from
   * now still has no quota set, email the admin once with the full list for
   * that date — students can't self-book an unlimited-quota Bimbingan slot
   * in practice, so this is effectively "not ready yet". */
  async checkAndSendMissingQuotaReminder(): Promise<boolean> {
    const missingQuota = await this.getMissingQuotaAlerts();
    if (missingQuota.length === 0) return false;

    await this.mailer.notifyAdminMissingQuota({
      date: missingQuota[0].date,
      activities: missingQuota.map((event) => ({
        title: event.title,
        startTime: event.startTime,
        endTime: event.endTime,
      })),
    });
    return true;
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async autoCancelNoShowBookings() {
    try {
      const cancelled = await this.cancelOverdueNoShowBookings();
      if (cancelled > 0) {
        this.logger.log(
          `Auto-cancelled ${cancelled} booking(s) with no riwayat submitted in time.`,
        );
      }
    } catch (error) {
      this.logger.error(
        'Failed to run no-show auto-cancel sweep',
        error as Error,
      );
    }
  }

  /** Marks (never deletes) any Bimbingan booking whose session starts
   * within NO_SHOW_DEADLINE_HOURS and has no riwayat recorded for that date
   * yet. Scoped to Bimbingan only — a Seminar TA slot is a one-off defense
   * with no riwayat concept, so it's never eligible for this. Marking
   * rather than deleting keeps the unique constraint in place so the same
   * date can't just be re-booked to dodge the deadline. */
  async cancelOverdueNoShowBookings(): Promise<number> {
    const now = new Date();
    const candidates = await this.prisma.scheduleBooking.findMany({
      where: { noShowAt: null, scheduleActivity: { category: 'Bimbingan' } },
      include: {
        scheduleActivity: { include: { exceptions: true } },
        thesisStudent: true,
      },
    });

    const due: {
      bookingId: string;
      email: string | null;
      notify: boolean;
      locale: string;
      studentName: string;
      date: string;
      startTime: string;
      endTime: string;
      location: string | null;
    }[] = [];
    for (const booking of candidates) {
      const activity = booking.scheduleActivity;
      const bookingDateKey = dateKey(booking.date);
      const exception = activity.exceptions.find(
        (item) => dateKey(item.date) === bookingDateKey,
      );
      if (exception?.cancelled) continue; // admin already cancelled this occurrence

      const startTime = effectiveStartTime(activity, exception);
      const deadline = new Date(
        occurrenceStartInstant(booking.date, startTime).getTime() -
          NO_SHOW_DEADLINE_HOURS * HOUR_MS,
      );
      if (now < deadline) continue;

      const progress = await this.prisma.thesisProgress.findUnique({
        where: {
          thesisStudentId_date: {
            thesisStudentId: booking.thesisStudentId,
            date: booking.date,
          },
        },
      });
      if (progress) continue;

      due.push({
        bookingId: booking.id,
        email: booking.thesisStudent.email,
        notify: booking.thesisStudent.notifyEmailEnabled,
        locale: booking.thesisStudent.locale,
        studentName: booking.thesisStudent.name || booking.thesisStudent.nim,
        date: bookingDateKey,
        startTime,
        endTime: exception?.endTime ?? activity.endTime,
        location: exception?.location ?? activity.location,
      });
    }

    if (due.length > 0) {
      await this.prisma.scheduleBooking.updateMany({
        where: { id: { in: due.map((item) => item.bookingId) } },
        data: { noShowAt: now },
      });
      for (const item of due) {
        if (!item.email || !item.notify) continue;
        void this.mailer
          .notifyStudentBookingCancelled({
            to: item.email,
            locale: item.locale,
            studentName: item.studentName,
            date: item.date,
            startTime: item.startTime,
            endTime: item.endTime,
            location: item.location,
          })
          .catch(() => {});
      }
    }
    return due.length;
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async remindStudentsToFillRiwayat() {
    try {
      const sent = await this.sendFillRiwayatReminders();
      if (sent > 0) {
        this.logger.log(`Sent ${sent} fill-riwayat reminder(s) (H-2).`);
      }
    } catch (error) {
      this.logger.error(
        'Failed to run fill-riwayat reminder sweep',
        error as Error,
      );
    }
  }

  /** Emails a student once their booked session is within
   * FILL_REMINDER_HOURS and no riwayat has been recorded for that date yet
   * — a nudge before the auto-cancel deadline in cancelOverdueNoShowBookings
   * actually bites. */
  async sendFillRiwayatReminders(): Promise<number> {
    const now = new Date();
    const candidates = await this.prisma.scheduleBooking.findMany({
      where: {
        noShowAt: null,
        unfilledReminderSentAt: null,
        scheduleActivity: { category: 'Bimbingan' },
      },
      include: {
        scheduleActivity: { include: { exceptions: true } },
        thesisStudent: true,
      },
    });

    let sentCount = 0;
    for (const booking of candidates) {
      const activity = booking.scheduleActivity;
      const bookingDateKey = dateKey(booking.date);
      const exception = activity.exceptions.find(
        (item) => dateKey(item.date) === bookingDateKey,
      );
      if (exception?.cancelled) continue;

      const startTime = effectiveStartTime(activity, exception);
      const sessionStart = occurrenceStartInstant(booking.date, startTime);
      const reminderAt = new Date(
        sessionStart.getTime() - FILL_REMINDER_HOURS * HOUR_MS,
      );
      if (now < reminderAt || now >= sessionStart) continue;

      const student = booking.thesisStudent;
      if (!student.email || !student.notifyReminderEnabled) continue;

      const progress = await this.prisma.thesisProgress.findUnique({
        where: {
          thesisStudentId_date: {
            thesisStudentId: booking.thesisStudentId,
            date: booking.date,
          },
        },
      });
      if (progress) continue;

      await this.mailer.notifyStudentFillReminder({
        to: student.email,
        locale: student.locale,
        studentName: student.name || student.nim,
        date: bookingDateKey,
        startTime,
        endTime: exception?.endTime ?? activity.endTime,
        location: exception?.location ?? activity.location,
        bimbinganMode: activity.bimbinganMode,
      });
      await this.prisma.scheduleBooking.update({
        where: { id: booking.id },
        data: { unfilledReminderSentAt: now },
      });
      sentCount += 1;
    }
    return sentCount;
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async remindStudentsSessionReady() {
    try {
      const sent = await this.sendSessionReadyReminders();
      if (sent > 0) {
        this.logger.log(`Sent ${sent} session-ready reminder(s) (H-1).`);
      }
    } catch (error) {
      this.logger.error(
        'Failed to run session-ready reminder sweep',
        error as Error,
      );
    }
  }

  /** Emails a student once their booked session is within
   * NO_SHOW_DEADLINE_HOURS and riwayat for that date is already recorded —
   * a plain "you're all set, see you soon" heads-up, distinct from the
   * auto-cancel warning sent to students who haven't filled it in. */
  async sendSessionReadyReminders(): Promise<number> {
    const now = new Date();
    const candidates = await this.prisma.scheduleBooking.findMany({
      where: {
        noShowAt: null,
        filledReminderSentAt: null,
        scheduleActivity: { category: 'Bimbingan' },
      },
      include: {
        scheduleActivity: { include: { exceptions: true } },
        thesisStudent: true,
      },
    });

    let sentCount = 0;
    for (const booking of candidates) {
      const activity = booking.scheduleActivity;
      const bookingDateKey = dateKey(booking.date);
      const exception = activity.exceptions.find(
        (item) => dateKey(item.date) === bookingDateKey,
      );
      if (exception?.cancelled) continue;

      const startTime = effectiveStartTime(activity, exception);
      const sessionStart = occurrenceStartInstant(booking.date, startTime);
      const reminderAt = new Date(
        sessionStart.getTime() - NO_SHOW_DEADLINE_HOURS * HOUR_MS,
      );
      if (now < reminderAt || now >= sessionStart) continue;

      const student = booking.thesisStudent;
      if (!student.email || !student.notifyReminderEnabled) continue;

      const progress = await this.prisma.thesisProgress.findUnique({
        where: {
          thesisStudentId_date: {
            thesisStudentId: booking.thesisStudentId,
            date: booking.date,
          },
        },
      });
      if (!progress) continue;

      const nextChapter =
        await this.thesisStudentsService.getNextChapterToPrepare(
          booking.thesisStudentId,
        );

      await this.mailer.notifyStudentSessionReminder({
        to: student.email,
        locale: student.locale,
        studentName: student.name || student.nim,
        date: bookingDateKey,
        startTime,
        endTime: exception?.endTime ?? activity.endTime,
        location: exception?.location ?? activity.location,
        bimbinganMode: activity.bimbinganMode,
        nextChapter,
      });
      await this.prisma.scheduleBooking.update({
        where: { id: booking.id },
        data: { filledReminderSentAt: now },
      });
      sentCount += 1;
    }
    return sentCount;
  }

  findAll() {
    return this.prisma.scheduleActivity.findMany({
      orderBy: [{ order: 'asc' }, { dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async findOneAny(id: string) {
    const item = await this.prisma.scheduleActivity.findUnique({
      where: { id },
      include: { exceptions: true, bookings: true },
    });
    if (!item)
      throw new NotFoundException(`Schedule activity "${id}" not found`);
    return item;
  }

  async findPublishedOccurrences(fromValue: string, toValue: string) {
    const from = dateAtUtcMidnight(fromValue);
    const to = dateAtUtcMidnight(toValue);
    if (from >= to) throw new BadRequestException('"to" must be after "from"');

    const activities = await this.prisma.scheduleActivity.findMany({
      where: { published: true, startDate: { lt: to } },
      orderBy: [{ order: 'asc' }, { startTime: 'asc' }],
      include: { exceptions: true, bookings: true },
    });

    return activities.flatMap((activity) =>
      this.expandOccurrences(activity, from, to),
    );
  }

  async addException(activityId: string, dto: CreateScheduleExceptionDto) {
    await this.findOneAny(activityId);
    const day = dateAtUtcMidnight(dto.date);
    // Presence of any override field means "change this date only"; with
    // none given it's a plain cancellation of that single occurrence.
    const hasOverride = [
      dto.title,
      dto.category,
      dto.startTime,
      dto.endTime,
      dto.className,
      dto.location,
      dto.quota,
    ].some((value) => value !== undefined);
    const overrideFields = {
      title: dto.title,
      category: dto.category,
      startTime: dto.startTime,
      endTime: dto.endTime,
      className: dto.className,
      location: dto.location,
      quota: dto.quota,
    };

    const exception = await this.prisma.scheduleException.upsert({
      where: {
        scheduleActivityId_date: { scheduleActivityId: activityId, date: day },
      },
      create: {
        scheduleActivityId: activityId,
        date: day,
        cancelled: !hasOverride,
        ...overrideFields,
      },
      update: {
        cancelled: !hasOverride,
        title: overrideFields.title ?? null,
        category: overrideFields.category ?? null,
        startTime: overrideFields.startTime ?? null,
        endTime: overrideFields.endTime ?? null,
        className: overrideFields.className ?? null,
        location: overrideFields.location ?? null,
        quota: overrideFields.quota ?? null,
      },
    });
    void this.announceUpcomingAvailability();
    return exception;
  }

  async removeException(activityId: string, date: string) {
    await this.prisma.scheduleException.deleteMany({
      where: { scheduleActivityId: activityId, date: dateAtUtcMidnight(date) },
    });
    void this.announceUpcomingAvailability();
    return { success: true };
  }

  listBookings(activityId: string, date: string) {
    return this.prisma.scheduleBooking.findMany({
      where: { scheduleActivityId: activityId, date: dateAtUtcMidnight(date) },
      include: { thesisStudent: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** All bookings across every occurrence of this activity — who's
   * registered and for which date, not scoped to a single day. */
  listAllBookingsForActivity(activityId: string) {
    return this.prisma.scheduleBooking.findMany({
      where: { scheduleActivityId: activityId },
      include: { thesisStudent: true },
      orderBy: { date: 'asc' },
    });
  }

  async addBooking(activityId: string, dto: CreateScheduleBookingDto) {
    const activity = await this.findOneAny(activityId);
    const day = dateAtUtcMidnight(dto.date);
    const dayKeyStr = dateKey(day);

    const exception = activity.exceptions.find(
      (item) => dateKey(item.date) === dayKeyStr,
    );
    if (exception?.cancelled) {
      throw new BadRequestException('Tanggal ini sedang dibatalkan');
    }

    const quota = effectiveQuota(activity, exception);
    if (quota !== null) {
      const bookedCount = activity.bookings.filter(
        (booking) => dateKey(booking.date) === dayKeyStr && !booking.noShowAt,
      ).length;
      if (bookedCount >= quota) {
        throw new BadRequestException('Kuota sudah penuh');
      }
    }

    try {
      return await this.prisma.scheduleBooking.create({
        data: {
          scheduleActivityId: activityId,
          date: day,
          thesisStudentId: dto.thesisStudentId,
        },
        include: { thesisStudent: true },
      });
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new BadRequestException(
          'Mahasiswa ini sudah terdaftar pada tanggal ini',
        );
      }
      throw error;
    }
  }

  async removeBooking(activityId: string, bookingId: string) {
    await this.prisma.scheduleBooking.deleteMany({
      where: { id: bookingId, scheduleActivityId: activityId },
    });
    return { success: true };
  }

  /** A student whose bimbingan the dosen has closed ("Selesai") can no
   * longer book, list or cancel sessions — same rule as every other
   * self-service path (see ThesisStudentsService.findByEmail). */
  private assertGuidanceOpen(student: { status: string }) {
    if (student.status === FINISHED_STATUS) {
      throw new ForbiddenException(
        'Bimbingan kamu sudah selesai, jadi akses ke sistem ini sudah ditutup.',
      );
    }
  }

  /**
   * Public self-service booking: the caller has already been verified as
   * the owner of `email` by the Next.js layer (which independently signs
   * and checks its own site-user session cookie) — the backend cannot
   * re-verify this against Google since the original id_token no longer
   * exists by the time a booking happens. What the backend *does* enforce
   * is that the email belongs to a thesis student the admin has already
   * registered; unregistered emails are rejected rather than auto-enrolled.
   */
  async selfBook(activityId: string, date: string, email: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const student = await this.prisma.thesisStudent.findUnique({
      where: { email: normalizedEmail },
    });
    if (!student) {
      throw new BadRequestException(
        'Email kamu belum terdaftar sebagai mahasiswa bimbingan. Hubungi dosen pembimbing untuk didaftarkan terlebih dahulu.',
      );
    }
    this.assertGuidanceOpen(student);

    const day = dateAtUtcMidnight(date);
    const today = dateAtUtcMidnight(new Date());
    if (day < today) {
      throw new BadRequestException(
        'Tidak bisa mendaftar untuk tanggal yang sudah lewat.',
      );
    }
    if (day.getTime() > today.getTime() + SELF_BOOK_WINDOW_DAYS * DAY_MS) {
      throw new BadRequestException(
        `Pendaftaran hanya bisa untuk ${SELF_BOOK_WINDOW_DAYS} hari ke depan.`,
      );
    }

    const activity = await this.prisma.scheduleActivity.findUnique({
      where: { id: activityId },
      include: { exceptions: true },
    });
    if (!activity) {
      throw new NotFoundException(
        `Schedule activity "${activityId}" not found`,
      );
    }

    // Self-booking only exists for routine Bimbingan sessions. Seminar TA
    // slots are fixed committee assignments the admin sets up directly (see
    // canAssignOwnStudent in the calendar UI) — a student never registers
    // themselves onto one, so this is rejected here too, not just hidden
    // from the widget.
    if (activity.category !== 'Bimbingan') {
      throw new BadRequestException(
        'Pendaftaran mandiri hanya tersedia untuk jadwal Bimbingan.',
      );
    }

    // A Bimbingan slot with no quota configured isn't actually open yet —
    // the admin hasn't confirmed it. Self-booking must stay blocked until
    // a quota is set (the H-2 reminder above nudges the admin to do so);
    // this mirrors the "Jadwal Tersedia" list, which already hides these.
    const dayKeyStr = dateKey(day);
    const exception = activity.exceptions.find(
      (item) => dateKey(item.date) === dayKeyStr,
    );
    if (effectiveQuota(activity, exception) === null) {
      throw new BadRequestException(
        'Kuota bimbingan untuk tanggal ini belum diatur dosen pembimbing. Coba lagi nanti atau konfirmasi langsung via WhatsApp.',
      );
    }

    // Once a Bimbingan slot on this date has already been auto-cancelled
    // for not submitting riwayat in time, that date is locked out for the
    // rest of the day — re-booking would just let a student dodge the
    // consequence by trying again.
    const noShowThisDate = await this.prisma.scheduleBooking.findFirst({
      where: {
        thesisStudentId: student.id,
        date: day,
        noShowAt: { not: null },
        scheduleActivity: { category: 'Bimbingan' },
      },
    });
    if (noShowThisDate) {
      throw new BadRequestException(
        'Jadwal bimbingan pada tanggal ini sudah otomatis dibatalkan karena riwayat tidak diisi tepat waktu. Pilih tanggal lain.',
      );
    }

    const { start: weekStart, end: weekEnd } = weekRange(day);
    const weeklyCount = await this.prisma.scheduleBooking.count({
      where: {
        thesisStudentId: student.id,
        date: { gte: weekStart, lt: weekEnd },
        scheduleActivity: { category: 'Bimbingan' },
      },
    });
    if (weeklyCount >= SELF_BOOK_WEEKLY_LIMIT) {
      throw new BadRequestException(
        `Maksimal ${SELF_BOOK_WEEKLY_LIMIT} kali pemilihan jadwal bimbingan dalam 1 minggu yang sama.`,
      );
    }

    return this.addBooking(activityId, {
      date,
      thesisStudentId: student.id,
    });
  }

  /** Public self-service: student's own upcoming/past bookings, resolved by
   * the same email-match trust model as selfBook(). */
  async listMyBookings(email: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const student = await this.prisma.thesisStudent.findUnique({
      where: { email: normalizedEmail },
    });
    if (!student) {
      throw new BadRequestException(
        'Email kamu belum terdaftar sebagai mahasiswa bimbingan.',
      );
    }
    this.assertGuidanceOpen(student);

    const bookings = await this.prisma.scheduleBooking.findMany({
      where: { thesisStudentId: student.id },
      include: { scheduleActivity: { include: { exceptions: true } } },
      orderBy: { date: 'asc' },
    });

    return Promise.all(
      bookings.map(async (booking) => {
        const activity = booking.scheduleActivity;
        const bookingDateKey = dateKey(booking.date);
        const exception = activity.exceptions.find(
          (item) => dateKey(item.date) === bookingDateKey,
        );

        // Registration order among everyone who booked this same
        // date/slot — first to self-book (earliest createdAt) is #1, so
        // "siapa yang pilih duluan" is answered by counting how many
        // bookings on this slot were made before this one.
        const earlierCount = await this.prisma.scheduleBooking.count({
          where: {
            scheduleActivityId: activity.id,
            date: booking.date,
            createdAt: { lt: booking.createdAt },
          },
        });

        return {
          bookingId: booking.id,
          activityId: activity.id,
          date: bookingDateKey,
          title: exception?.title ?? activity.title,
          startTime: exception?.startTime ?? activity.startTime,
          endTime: exception?.endTime ?? activity.endTime,
          location: exception?.location ?? activity.location,
          className: exception?.className ?? activity.className,
          noShowAt: booking.noShowAt ? booking.noShowAt.toISOString() : null,
          // Set once the dosen has granted the one-time 24-hour late-fill for
          // this (auto-cancelled) booking; the student's riwayat form opens
          // that date until then.
          lateFillUntil: booking.lateFillUntil
            ? booking.lateFillUntil.toISOString()
            : null,
          order: earlierCount + 1,
          quota: effectiveQuota(activity, exception),
        };
      }),
    );
  }

  /** Public self-service cancellation: ownership is verified by matching
   * the booking's thesisStudentId against the student resolved from
   * `email`, mirroring requireOwnProgress() in thesis-students.service.ts. */
  async selfCancelBooking(bookingId: string, email: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const [booking, student] = await Promise.all([
      this.prisma.scheduleBooking.findUnique({ where: { id: bookingId } }),
      this.prisma.thesisStudent.findUnique({
        where: { email: normalizedEmail },
      }),
    ]);
    if (!booking || !student || booking.thesisStudentId !== student.id) {
      throw new NotFoundException(`Booking "${bookingId}" not found`);
    }
    this.assertGuidanceOpen(student);

    if (booking.noShowAt) {
      throw new BadRequestException(
        'Jadwal ini sudah otomatis dibatalkan dan tidak perlu dibatalkan lagi.',
      );
    }

    // Once progress has been recorded for this date, the session already
    // happened and was documented — cancelling would let a student erase
    // the booking behind a submitted report.
    const progress = await this.prisma.thesisProgress.findUnique({
      where: {
        thesisStudentId_date: {
          thesisStudentId: student.id,
          date: booking.date,
        },
      },
    });
    if (progress) {
      throw new BadRequestException(
        'Tidak bisa membatalkan jadwal yang progressnya sudah dicatat.',
      );
    }

    await this.prisma.scheduleBooking.delete({ where: { id: bookingId } });
    return { success: true };
  }

  async create(dto: CreateScheduleActivityDto) {
    this.validateTimes(dto.startTime, dto.endTime);
    const activity = await this.prisma.scheduleActivity.create({
      data: {
        ...dto,
        title: dto.title.trim(),
        className: dto.className?.trim() || null,
        location: dto.location?.trim() || null,
        startDate: dateAtUtcMidnight(dto.startDate),
      },
    });
    void this.announceUpcomingAvailability();
    return activity;
  }

  async update(id: string, dto: UpdateScheduleActivityDto) {
    const current = await this.findOneAny(id);
    this.validateTimes(
      dto.startTime ?? current.startTime,
      dto.endTime ?? current.endTime,
    );

    const activity = await this.prisma.scheduleActivity.update({
      where: { id },
      data: {
        ...dto,
        title: dto.title?.trim(),
        className:
          dto.className === undefined
            ? undefined
            : dto.className.trim() || null,
        location:
          dto.location === undefined ? undefined : dto.location.trim() || null,
        startDate: dto.startDate ? dateAtUtcMidnight(dto.startDate) : undefined,
      },
    });
    void this.announceUpcomingAvailability();
    return activity;
  }

  async remove(id: string) {
    await this.findOneAny(id);
    return this.prisma.scheduleActivity.delete({ where: { id } });
  }

  private validateTimes(startTime: string, endTime: string) {
    if (startTime >= endTime) {
      throw new BadRequestException('End time must be after start time');
    }
  }

  /** Records every ready-to-book Bimbingan occurrence once, then sends one
   * privacy-safe BCC email fan-out. A later edit cannot duplicate the bell
   * entry or email because of the activity/date unique key. */
  private async announceUpcomingAvailability() {
    try {
      const today = dateAtUtcMidnight(new Date());
      const until = new Date(
        today.getTime() + (SELF_BOOK_WINDOW_DAYS + 1) * DAY_MS,
      );
      const occurrences = await this.findPublishedOccurrences(
        dateKey(today),
        dateKey(until),
      );
      const ready = occurrences.filter(
        (item) => item.category === 'Bimbingan' && item.quota !== null,
      );
      const created: typeof ready = [];
      for (const item of ready) {
        const date = dateAtUtcMidnight(item.start);
        const existing =
          await this.prisma.scheduleAvailabilityNotification.findUnique({
            where: {
              scheduleActivityId_date: {
                scheduleActivityId: item.activityId,
                date,
              },
            },
          });
        if (existing) continue;
        await this.prisma.scheduleAvailabilityNotification.create({
          data: {
            scheduleActivityId: item.activityId,
            date,
            title: item.title,
            startTime: item.start.slice(11, 16),
            endTime: item.end.slice(11, 16),
            location: item.location,
            quota: item.quota!,
          },
        });
        created.push(item);
      }
      if (created.length === 0) return;
      const students = await this.prisma.thesisStudent.findMany({
        where: {
          status: 'Berjalan',
          email: { not: null },
          notifyEmailEnabled: true,
        },
        select: { email: true, locale: true },
      });
      await this.mailer.notifyStudentsScheduleAvailable({
        recipients: students.flatMap((student) =>
          student.email
            ? [{ email: student.email, locale: student.locale }]
            : [],
        ),
        activities: created.map((item) => ({
          title: item.title,
          date: item.start.slice(0, 10),
          startTime: item.start.slice(11, 16),
          endTime: item.end.slice(11, 16),
          location: item.location,
          quota: item.quota!,
        })),
      });
    } catch (error) {
      this.logger.error(
        'Failed to announce upcoming Bimbingan availability',
        error as Error,
      );
    }
  }

  private expandOccurrences(
    activity: ScheduleActivity & {
      exceptions: ScheduleException[];
      bookings: ScheduleBooking[];
    },
    from: Date,
    to: Date,
  ) {
    const anchor = dateAtUtcMidnight(activity.startDate);
    const offset = (activity.dayOfWeek - isoDayOfWeek(anchor) + 7) % 7;
    const firstOccurrence = new Date(anchor.getTime() + offset * DAY_MS);
    const exceptionsByDate = new Map(
      activity.exceptions.map((exception) => [
        dateKey(exception.date),
        exception,
      ]),
    );
    const bookedCountByDate = new Map<string, number>();
    for (const booking of activity.bookings) {
      if (booking.noShowAt) continue;
      const key = dateKey(booking.date);
      bookedCountByDate.set(key, (bookedCountByDate.get(key) ?? 0) + 1);
    }
    const events: ScheduleOccurrence[] = [];

    for (let week = 0; week < activity.recurrenceWeeks; week += 1) {
      const occurrence = new Date(
        firstOccurrence.getTime() + week * 7 * DAY_MS,
      );
      if (occurrence < from || occurrence >= to) continue;

      const occurrenceDate = dateKey(occurrence);
      const exception = exceptionsByDate.get(occurrenceDate);
      if (exception?.cancelled) continue;

      events.push({
        id: `${activity.id}-${occurrenceDate}`,
        activityId: activity.id,
        title: exception?.title ?? activity.title,
        category: exception?.category ?? activity.category,
        className: exception?.className ?? activity.className,
        location: exception?.location ?? activity.location,
        start: `${occurrenceDate}T${exception?.startTime ?? activity.startTime}:00+07:00`,
        end: `${occurrenceDate}T${exception?.endTime ?? activity.endTime}:00+07:00`,
        allDay: false,
        quota: effectiveQuota(activity, exception),
        bookedCount: bookedCountByDate.get(occurrenceDate) ?? 0,
        bimbinganMode: activity.bimbinganMode,
      });
    }

    return events;
  }
}
