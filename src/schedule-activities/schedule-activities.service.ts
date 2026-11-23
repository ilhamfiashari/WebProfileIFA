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
import {
  generateBookingInviteToken,
  hashBookingInviteToken,
} from './booking-invite-token';
import {
  bookingSeatMode,
  countActiveSeats,
  countLiveExtraSeats,
  effectiveBookingMode,
  effectiveQuotas,
  effectiveQuotasWithExtra,
  isActiveSeat,
  isHybrid,
  isLiveExtraSeat,
  isSlotOpen,
  SEAT_MODES,
  seatTakenAt,
  type SeatMode,
} from './hybrid';
import {
  activeBlock,
  bookingClosesAt,
  dueSessionReminder,
  FILL_DEADLINE_HOURS,
  fillDeadline,
  normalizeSessionReminderHours,
  parseSessionReminderHours,
  resolveBookingSessionReminderHours,
  serializeSessionReminderHours,
  SESSION_READY_HOURS,
} from './bimbingan-rules';
import { isCalendarDate, sessionInstant } from './session-time';
import { CreateManualSessionDto } from './dto/create-manual-session.dto';
import { CreateScheduleActivityDto } from './dto/create-schedule-activity.dto';
import { CreateScheduleBookingDto } from './dto/create-schedule-booking.dto';
import { CreateScheduleExceptionDto } from './dto/create-schedule-exception.dto';
import { UpdateScheduleActivityDto } from './dto/update-schedule-activity.dto';

// Capstone-only: how many teammates one booking may invite onto the same
// sitting, mirroring @ArrayMaxSize on SelfBookScheduleDto.inviteNims.
const MAX_INVITES_PER_BOOKING = 4;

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
// The riwayat must be filled 24 hours before the session starts (see
// bimbingan-rules.ts). If it is not, the booking is auto-cancelled, that date is
// locked out from further self-booking/progress for this student, and the miss
// counts toward a booking block. The reminders at 48 and 27 hours before the
// session, and the "all set" email 1 hour before, live in the same file.
// Widest window the admin session picker may ask for at once (a month view
// plus its leading/trailing days).
const ADMIN_SESSIONS_MAX_DAYS = 62;

const MANUAL_SESSION_NOT_BOOKABLE =
  'Sesi bimbingan manual tidak bisa dipesan; dosen menambahkan mahasiswanya langsung.';
const MANUAL_SESSION_TITLE = 'Bimbingan manual';

/** How long a student the dosen added by hand has to fill the riwayat. */
const DOSEN_ADDED_FILL_WINDOW_MS = 24 * HOUR_MS;

/**
 * Fill deadline of a seat the dosen added by hand. A session that had already
 * ended when the student was added: 24h from the add (stored on the booking
 * as its fill window, lateFillUntil). A session still to come: the student
 * fills the riwayat after it, so the 24h count from the session's END —
 * never from the add, or a booking added days ahead would be voided before
 * the session even took place. Derived from the current session end, so a
 * later change of the session time moves it too. Older rows that stored a
 * longer extraFillUntil keep it: this never shortens a deadline.
 */
export function dosenAddedFillDeadline(
  booking: {
    lateFillGrantedAt: Date | null;
    lateFillUntil: Date | null;
    extraFillUntil: Date | null;
  },
  sessionEnd: Date,
): Date {
  if (booking.lateFillGrantedAt && booking.lateFillUntil) {
    return booking.lateFillUntil;
  }
  const afterSession = sessionEnd.getTime() + DOSEN_ADDED_FILL_WINDOW_MS;
  return new Date(
    Math.max(afterSession, booking.extraFillUntil?.getTime() ?? 0),
  );
}

/** The booking fields of a seat the dosen added by hand (outside the quota),
 * shared by addExtraBooking and createManualSession. `fillUntil` is only
 * stored for an ended session; see dosenAddedFillDeadline. */
function extraSeatFields(
  now: Date,
  fillUntil: Date,
  sessionEnded: boolean,
  seatMode: SeatMode | null,
) {
  return {
    addedByDosenAt: now,
    extraFillUntil: sessionEnded ? fillUntil : null,
    // The "fill your riwayat" nudge would only repeat the dosen's email.
    unfilledReminderSentAt: now,
    seatMode,
    // Ended session: the 24h is a fill window on the riwayat itself.
    // Otherwise any grant left over from an earlier booking on the same row
    // is cleared, or it would close the date again.
    lateFillGrantedAt: sessionEnded ? now : null,
    lateFillUntil: sessionEnded ? fillUntil : null,
    // Free text is the dosen's own late-fill note; the admin panel labels
    // these bookings itself (addedByDosenAt + lateFillGrantedAt).
    lateFillNote: null,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    !!error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'P2002'
  );
}

export type ScheduleOccurrence = {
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
  // Hybrid sessions only: the separate Async quota (null for every other
  // mode, and while a hybrid session has not set one yet).
  asyncQuota: number | null;
  // Active seats in total (every mode); the two below split that total for a
  // hybrid session and are 0 for any other mode.
  bookedCount: number;
  bookedCountLuring: number;
  bookedCountAsync: number;
  bimbinganMode: string | null;
  fillDeadlineHours: number;
  fillReminderHours: number | null;
  sessionReminderHours: number[];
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

/** Open for booking: a hybrid occurrence needs both quotas, any other mode
 * only the regular one. */
function isOccurrenceOpen(
  event: Pick<ScheduleOccurrence, 'bimbinganMode' | 'quota' | 'asyncQuota'>,
) {
  return isSlotOpen(event.bimbinganMode, {
    luring: event.quota,
    async: event.asyncQuota,
  });
}

const SEAT_MODE_ONLY_FOR_HYBRID =
  'Mode bimbingan hanya bisa dipilih untuk sesi Hybrid.';

/** The seat mode a new booking gets. Only a hybrid session takes one: any
 * other session refuses a requested mode outright. A hybrid session falls
 * back to `fallback` when none (or an unknown value) is sent, and without a
 * fallback the request is refused. */
function resolveSeatMode(
  activityMode: string | null,
  requested: string | null | undefined,
  fallback?: SeatMode,
): SeatMode | null {
  if (!isHybrid(activityMode)) {
    if (requested != null) {
      throw new BadRequestException(SEAT_MODE_ONLY_FOR_HYBRID);
    }
    return null;
  }
  const chosen = SEAT_MODES.find((mode) => mode === requested) ?? fallback;
  if (!chosen) {
    throw new BadRequestException(
      'Pilih mode bimbingan: Sync Luring atau Async.',
    );
  }
  return chosen;
}

/** "Quota full" for one seat mode; null is a non-hybrid session's single
 * quota. */
function seatQuotaFullMessage(seatMode: SeatMode | null) {
  if (seatMode === 'sync_luring') return 'Kuota Sync Luring sudah penuh';
  if (seatMode === 'async') return 'Kuota Async sudah penuh';
  return 'Kuota sudah penuh';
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
  private overdueSweepInFlight: Promise<number> | null = null;

  constructor(
    private prisma: PrismaService,
    private mailer: ThesisNotificationMailer,
    private thesisStudentsService: ThesisStudentsService,
  ) {}

  /** Deduplicates concurrent overdue-booking sweeps triggered by incoming
   * HTTP requests or capacity checks so overdue slots free their quota
   * immediately without waiting for the 5-minute cron tick. */
  async sweepOverdueBookings(): Promise<number> {
    if (!this.overdueSweepInFlight) {
      this.overdueSweepInFlight = this.cancelOverdueNoShowBookings().finally(
        () => {
          this.overdueSweepInFlight = null;
        },
      );
    }
    return this.overdueSweepInFlight;
  }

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
      .filter(
        (event) => event.category === 'Bimbingan' && !isOccurrenceOpen(event),
      )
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

  /** Marks (never deletes) any Bimbingan booking whose riwayat deadline (24
   * hours before the session starts) has passed with no riwayat recorded for
   * that date. Scoped to Bimbingan only — a Seminar TA slot is a one-off defense
   * with no riwayat concept, so it's never eligible for this. Marking
   * rather than deleting keeps the unique constraint in place so the same
   * date can't just be re-booked to dodge the deadline. */
  async cancelOverdueNoShowBookings(): Promise<number> {
    const now = new Date();
    const candidates = await this.prisma.scheduleBooking.findMany({
      where: {
        noShowAt: null,
        cancelledAt: null,
        scheduleActivity: { category: 'Bimbingan' },
      },
      include: {
        scheduleActivity: { include: { exceptions: true } },
        thesisStudent: true,
      },
    });

    const due: {
      bookingId: string;
      studentId: string;
      /** A session the student chose themselves counts as a miss; one the dosen added by hand does not. */
      counts: boolean;
      email: string | null;
      notify: boolean;
      locale: string;
      studentName: string;
      date: string;
      startTime: string;
      endTime: string;
      location: string | null;
      fillDeadlineHours: number;
    }[] = [];
    for (const booking of candidates) {
      const activity = booking.scheduleActivity;
      const bookingDateKey = dateKey(booking.date);
      const exception = activity.exceptions.find(
        (item) => dateKey(item.date) === bookingDateKey,
      );
      if (exception?.cancelled) continue; // admin already cancelled this occurrence

      const startTime = effectiveStartTime(activity, exception);
      // A student the dosen added by hand is never voided before their
      // session has ended: they fill the riwayat within 24h of the session
      // end (or of the add, for a session that had already ended). Everyone
      // else must have it filled 24 hours before the session starts.
      const dosenAdded = Boolean(
        booking.addedByDosenAt || booking.extraFillUntil,
      );
      const deadline = dosenAdded
        ? dosenAddedFillDeadline(
            booking,
            sessionInstant(
              booking.date,
              exception?.endTime ?? activity.endTime,
            ),
          )
        : fillDeadline(
            booking,
            occurrenceStartInstant(booking.date, startTime),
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
        studentId: booking.thesisStudentId,
        counts: !dosenAdded,
        email: booking.thesisStudent.email,
        notify: booking.thesisStudent.notifyEmailEnabled,
        locale: booking.thesisStudent.locale,
        studentName: booking.thesisStudent.name || booking.thesisStudent.nim,
        date: bookingDateKey,
        startTime,
        endTime: exception?.endTime ?? activity.endTime,
        location: exception?.location ?? activity.location,
        fillDeadlineHours: booking.fillDeadlineHours,
      });
    }

    if (due.length > 0) {
      const counted = due
        .filter((item) => item.counts)
        .map((item) => item.bookingId);
      const notCounted = due
        .filter((item) => !item.counts)
        .map((item) => item.bookingId);
      if (notCounted.length > 0) {
        await this.prisma.scheduleBooking.updateMany({
          where: { id: { in: notCounted } },
          data: { noShowAt: now },
        });
      }
      if (counted.length > 0) {
        await this.prisma.scheduleBooking.updateMany({
          where: { id: { in: counted } },
          data: { noShowAt: now, autoCancelledAt: now },
        });
      }
      // A miss may block the student from booking again; their email follows the cancellation.
      for (const studentId of new Set(
        due.filter((item) => item.counts).map((item) => item.studentId),
      )) {
        try {
          await this.thesisStudentsService.applyBimbinganBlock(studentId, now);
        } catch (error) {
          this.logger.error(
            `Failed to apply the bimbingan block for student ${studentId}`,
            error as Error,
          );
        }
      }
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
            fillDeadlineHours: item.fillDeadlineHours,
          })
          .catch(() => {});
      }
    }
    return due.length;
  }

  /** Pre-deadline "fill your riwayat" reminders are disabled: students receive
   * the deadline upfront when the schedule is published, and only post-fill
   * session reminders run for students who have submitted their riwayat. */
  sendFillRiwayatReminders(): Promise<number> {
    return Promise.resolve(0);
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async remindStudentsSessionReady() {
    try {
      const sent = await this.sendSessionReadyReminders();
      if (sent > 0) {
        this.logger.log(`Sent ${sent} session-ready reminder(s).`);
      }
    } catch (error) {
      this.logger.error(
        'Failed to run session-ready reminder sweep',
        error as Error,
      );
    }
  }

  /** Emails a student whose riwayat for the booked date is already recorded
   * at each configured post-fill reminder timing (e.g. [12, 3, 1] hours before
   * session start, or H-1 by default). */
  async sendSessionReadyReminders(): Promise<number> {
    const now = new Date();
    const earliestDate = dateAtUtcMidnight(
      new Date(now.getTime() - 2 * DAY_MS),
    );
    const candidates = await this.prisma.scheduleBooking.findMany({
      where: {
        noShowAt: null,
        cancelledAt: null,
        date: { gte: earliestDate },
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
      const due = dueSessionReminder(booking, sessionStart, now);
      if (!due) continue;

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
        bimbinganMode: effectiveBookingMode(
          activity.bimbinganMode,
          booking.seatMode,
        ),
        nextChapter,
        hoursBefore: due.hoursBefore,
      });
      await this.prisma.scheduleBooking.update({
        where: { id: booking.id },
        data: {
          filledReminderSentAt: now,
          sessionRemindersSent: serializeSessionReminderHours(due.markSent),
        },
      });
      sentCount += 1;
    }
    return sentCount;
  }

  findAll() {
    // The recurring schedule the admin manages. A manual one-off session is
    // not part of it (it lives on the student's bookings and the week table),
    // and editing it here could publish it as an open slot.
    return this.prisma.scheduleActivity.findMany({
      where: { isManual: false },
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

    // Manual sessions are never published; the explicit filter keeps them out
    // of every open-slot list even if one were (public/student calendar,
    // availability emails, missing-quota alerts, seminar import checks).
    const activities = await this.prisma.scheduleActivity.findMany({
      where: { published: true, isManual: false, startDate: { lt: to } },
      orderBy: [{ order: 'asc' }, { startTime: 'asc' }],
      include: { exceptions: true, bookings: true },
    });

    return activities.flatMap((activity) =>
      expandOccurrences(activity, from, to),
    );
  }

  async addException(activityId: string, dto: CreateScheduleExceptionDto) {
    const activity = await this.findOneAny(activityId);
    const day = dateAtUtcMidnight(dto.date);
    // An explicit null means "no override", same as leaving it out.
    const asyncQuota = dto.asyncQuota ?? undefined;
    const fillDeadlineHours = dto.fillDeadlineHours ?? undefined;
    const requestedSessionReminders =
      dto.sessionReminderHours !== undefined
        ? dto.sessionReminderHours === null
          ? null
          : normalizeSessionReminderHours(dto.sessionReminderHours)
        : dto.fillReminderHours !== undefined
          ? dto.fillReminderHours === null
            ? null
            : normalizeSessionReminderHours([dto.fillReminderHours])
          : undefined;
    const fillReminderHours =
      requestedSessionReminders !== undefined
        ? requestedSessionReminders === null
          ? null
          : (requestedSessionReminders[0] ?? null)
        : undefined;
    const resultingCategory = dto.category ?? activity.category;
    const resultingDeadline =
      fillDeadlineHours ?? activity.fillDeadlineHours ?? FILL_DEADLINE_HOURS;
    const resultingReminderList =
      requestedSessionReminders !== undefined
        ? requestedSessionReminders
        : parseSessionReminderHours(activity.sessionReminderHours);
    this.validateReminderAndDeadline(
      resultingCategory,
      resultingDeadline,
      resultingReminderList,
    );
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
      asyncQuota,
      fillDeadlineHours,
      requestedSessionReminders,
    ].some((value) => value !== undefined);
    const serializedSessionReminders =
      requestedSessionReminders !== undefined
        ? serializeSessionReminderHours(requestedSessionReminders)
        : undefined;
    const overrideFields = {
      title: dto.title,
      category: dto.category,
      startTime: dto.startTime,
      endTime: dto.endTime,
      className: dto.className,
      location: dto.location,
      quota: dto.quota,
      asyncQuota,
      fillDeadlineHours,
      fillReminderHours,
      sessionReminderHours: serializedSessionReminders,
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
        asyncQuota: overrideFields.asyncQuota ?? null,
        fillDeadlineHours: overrideFields.fillDeadlineHours ?? null,
        fillReminderHours: overrideFields.fillReminderHours ?? null,
        sessionReminderHours: overrideFields.sessionReminderHours ?? null,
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

  async listBookings(activityId: string, date: string) {
    if (!isCalendarDate(date)) {
      throw new BadRequestException('Tanggal tidak valid.');
    }
    const rows = await this.prisma.scheduleBooking.findMany({
      where: { scheduleActivityId: activityId, date: dateAtUtcMidnight(date) },
      include: { thesisStudent: true },
      orderBy: { createdAt: 'asc' },
    });
    return this.withEffectiveSeatMode(activityId, rows);
  }

  /** All bookings across every occurrence of this activity — who's
   * registered and for which date, not scoped to a single day. */
  async listAllBookingsForActivity(activityId: string) {
    const rows = await this.prisma.scheduleBooking.findMany({
      where: { scheduleActivityId: activityId },
      include: { thesisStudent: true },
      orderBy: { date: 'asc' },
    });
    return this.withEffectiveSeatMode(activityId, rows);
  }

  /** Rows leave here with the seat mode they effectively have: a hybrid
   * session always carries one (a booking made before the series turned
   * hybrid has none stored, so it reads as Sync Luring), any other session
   * carries null whatever stale value is stored. */
  private async withEffectiveSeatMode<T extends { seatMode: string | null }>(
    activityId: string,
    rows: T[],
  ): Promise<T[]> {
    if (rows.length === 0) return rows;
    const activity = await this.prisma.scheduleActivity.findUnique({
      where: { id: activityId },
      select: { bimbinganMode: true },
    });
    const mode = activity?.bimbinganMode ?? null;
    return rows.map((row) => ({
      ...row,
      seatMode: bookingSeatMode(mode, row.seatMode),
    }));
  }

  async addBooking(
    activityId: string,
    dto: CreateScheduleBookingDto,
    options?: { originInviteId?: string },
  ) {
    const activity = await this.findOneAny(activityId);
    // A manual session has no regular seats; students join it only as extra
    // seats added by the dosen (addExtraBooking / createManualSession).
    if (activity.isManual) {
      throw new BadRequestException(MANUAL_SESSION_NOT_BOOKABLE);
    }
    const day = dateAtUtcMidnight(dto.date);
    const dayKeyStr = dateKey(day);

    const exception = activity.exceptions.find(
      (item) => dateKey(item.date) === dayKeyStr,
    );
    if (exception?.cancelled) {
      throw new BadRequestException('Tanggal ini sedang dibatalkan');
    }

    // Hybrid sessions need a seat mode; every other session refuses one.
    const seatMode = resolveSeatMode(activity.bimbinganMode, dto.seatMode);

    // Every booking counts toward the slot's quota, including one created
    // by accepting a Capstone teammate's invite — a teammate joining the
    // sitting still takes a seat, same as anyone who booked it directly. A
    // hybrid session has a separate quota per seat mode.
    const quotas = effectiveQuotas(activity, exception);
    const quota = seatMode === 'async' ? quotas.async : quotas.luring;
    if (quota !== null) {
      // Dosen-added, no-show and cancelled bookings hold no seat.
      const bookedCount = countActiveSeats(
        activity.bookings,
        dayKeyStr,
        activity.bimbinganMode,
        seatMode ?? undefined,
      );
      if (bookedCount >= quota) {
        const now = new Date();
        const hasOverdueCandidate =
          activity.category === 'Bimbingan' &&
          activity.bookings.some((b) => {
            if (b.noShowAt || b.cancelledAt) return false;
            if (dateKey(b.date) !== dayKeyStr) return false;
            if (!(b.createdAt instanceof Date)) return false;
            const dosenAdded = Boolean(b.addedByDosenAt || b.extraFillUntil);
            const deadline = dosenAdded
              ? dosenAddedFillDeadline(
                  b,
                  sessionInstant(
                    b.date,
                    exception?.endTime ?? activity.endTime,
                  ),
                )
              : fillDeadline(
                  b,
                  occurrenceStartInstant(
                    b.date,
                    effectiveStartTime(activity, exception),
                  ),
                );
            return now >= deadline;
          });
        if (hasOverdueCandidate && (await this.sweepOverdueBookings()) > 0) {
          const refreshed = await this.findOneAny(activityId);
          activity.bookings = refreshed.bookings;
          const refreshedCount = countActiveSeats(
            activity.bookings,
            dayKeyStr,
            activity.bimbinganMode,
            seatMode ?? undefined,
          );
          if (refreshedCount >= quota) {
            throw new BadRequestException(seatQuotaFullMessage(seatMode));
          }
        } else {
          throw new BadRequestException(seatQuotaFullMessage(seatMode));
        }
      }
    }

    const effectiveFillDeadlineHours =
      exception?.fillDeadlineHours ??
      activity.fillDeadlineHours ??
      FILL_DEADLINE_HOURS;
    const effectiveFillReminderHours =
      exception?.fillReminderHours !== undefined
        ? exception.fillReminderHours
        : (activity.fillReminderHours ?? null);
    const effectiveSessionReminderHours =
      exception?.sessionReminderHours != null
        ? exception.sessionReminderHours
        : (activity.sessionReminderHours ?? null);

    const booking = await this.prisma.scheduleBooking
      .create({
        data: {
          scheduleActivityId: activityId,
          date: day,
          thesisStudentId: dto.thesisStudentId,
          originInviteId: options?.originInviteId,
          seatMode,
          fillDeadlineHours: effectiveFillDeadlineHours,
          fillReminderHours: effectiveFillReminderHours,
          sessionReminderHours: effectiveSessionReminderHours,
        },
        include: { thesisStudent: true },
      })
      .catch((error: unknown) => {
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
      });

    // The check above ran before the row existed, so two requests can both
    // pass it for the last seat. Recount now that the row is written; a
    // booking that tipped the mode over its quota removes itself.
    await this.assertWithinSeatQuota(
      {
        activityId,
        activityMode: activity.bimbinganMode,
        date: day,
        seatMode,
        quota,
      },
      () => this.prisma.scheduleBooking.delete({ where: { id: booking.id } }),
    );
    return booking;
  }

  /**
   * Post-write seat check shared by every path that takes a quota seat
   * (booking, switching a hybrid seat to luring). Call it after the caller's
   * own write has committed: it counts the active seats of `seatMode` on
   * `date`, the caller's row included, and if that count is over `quota` it
   * runs `rollback` (which must undo only the caller's own write) and throws
   * the matching "Kuota … sudah penuh" error. `seatMode` null is a non-hybrid
   * session's single quota (every active seat counts); `quota` null means
   * unlimited, so nothing is checked.
   *
   * Guarantee: whichever racer commits last sees every competing row, so an
   * overbook can never survive. Trade-off: in an exact simultaneous race
   * both racers may see each other and both be rejected, leaving the seat
   * free — acceptable, the student just tries again. Counting (rather than
   * ranking by createdAt/id) is deliberate: createdAt is stamped before the
   * SQLite write lock is taken, so it does not follow commit order.
   */
  private async assertWithinSeatQuota(
    target: {
      activityId: string;
      activityMode: string | null;
      date: Date;
      seatMode: SeatMode | null;
      quota: number | null;
    },
    rollback: () => Promise<unknown>,
  ): Promise<void> {
    const { activityId, activityMode, date, seatMode, quota } = target;
    if (quota === null) return;
    const activeSeats = await this.prisma.scheduleBooking.findMany({
      where: {
        scheduleActivityId: activityId,
        date,
        noShowAt: null,
        cancelledAt: null,
        addedByDosenAt: null,
      },
      select: { id: true, seatMode: true },
    });
    const taken =
      seatMode === null
        ? activeSeats.length
        : activeSeats.filter(
            (seat) => bookingSeatMode(activityMode, seat.seatMode) === seatMode,
          ).length;
    if (taken > quota) {
      await rollback();
      throw new BadRequestException(seatQuotaFullMessage(seatMode));
    }
  }

  async removeBooking(activityId: string, bookingId: string) {
    await this.prisma.scheduleBooking.deleteMany({
      where: { id: bookingId, scheduleActivityId: activityId },
    });
    return { success: true };
  }

  /**
   * The dosen cancels one student's booked session. The booking is kept (so the
   * same date can't simply be re-booked) and marked inactive via noShowAt, which
   * every quota/reminder/active-schedule check already honours; cancelledAt marks
   * it as a dosen cancellation. A riwayat the student already filled for that
   * date stays on file but is flagged, so it no longer counts as a bimbingan.
   */
  async cancelBookingByDosen(
    activityId: string,
    bookingId: string,
    reason?: string,
  ) {
    const booking = await this.prisma.scheduleBooking.findFirst({
      where: { id: bookingId, scheduleActivityId: activityId },
      include: { scheduleActivity: true },
    });
    if (!booking) {
      throw new NotFoundException(`Booking "${bookingId}" not found`);
    }
    if (booking.scheduleActivity.category !== 'Bimbingan') {
      throw new BadRequestException(
        'Hanya jadwal bimbingan yang bisa dibatalkan dari sini.',
      );
    }
    if (booking.noShowAt) {
      throw new BadRequestException(
        'Jadwal ini sudah dibatalkan, jadi tidak perlu dibatalkan lagi.',
      );
    }

    const now = new Date();
    const cleanReason = reason?.trim() || null;
    const [claimed] = await this.prisma.$transaction([
      // Guarded on noShowAt so two quick clicks cancel exactly once.
      this.prisma.scheduleBooking.updateMany({
        where: { id: bookingId, noShowAt: null },
        data: {
          noShowAt: now,
          cancelledAt: now,
          cancelledReason: cleanReason,
        },
      }),
      this.prisma.thesisProgress.updateMany({
        where: {
          thesisStudentId: booking.thesisStudentId,
          date: booking.date,
          cancelledAt: null,
        },
        data: { cancelledAt: now },
      }),
    ]);
    if (claimed.count === 0) {
      throw new BadRequestException(
        'Jadwal ini sudah dibatalkan, jadi tidak perlu dibatalkan lagi.',
      );
    }
    return { success: true, cancelledAt: now.toISOString() };
  }

  /**
   * Undoes a cancellation the dosen made by mistake. Only a dosen's own
   * cancellation can be undone: one the sweep made (autoCancelledAt) is a miss
   * on the student's record, and is forgiven with a late-fill grant instead.
   * The seat must still be free, and the riwayat deadline must not have passed
   * in the meantime, or the sweep would void the booking again within minutes
   * and count it against the student.
   */
  async restoreBookingByDosen(activityId: string, bookingId: string) {
    const booking = await this.prisma.scheduleBooking.findFirst({
      where: { id: bookingId, scheduleActivityId: activityId },
      include: { scheduleActivity: { include: { exceptions: true } } },
    });
    if (!booking) {
      throw new NotFoundException(`Booking "${bookingId}" not found`);
    }
    const activity = booking.scheduleActivity;
    if (activity.category !== 'Bimbingan') {
      throw new BadRequestException(
        'Hanya jadwal bimbingan yang bisa dipulihkan dari sini.',
      );
    }
    if (!booking.noShowAt || !booking.cancelledAt) {
      throw new BadRequestException('Jadwal ini tidak sedang dibatalkan.');
    }
    if (booking.autoCancelledAt) {
      throw new BadRequestException(
        'Jadwal ini dibatalkan otomatis karena riwayat tidak diisi. Gunakan "Beri kelonggaran" untuk memulihkannya.',
      );
    }

    const bookingDateKey = dateKey(booking.date);
    const exception = activity.exceptions.find(
      (item) => dateKey(item.date) === bookingDateKey,
    );
    if (exception?.cancelled) {
      throw new BadRequestException('Tanggal ini sedang dibatalkan');
    }

    const progress = await this.prisma.thesisProgress.findUnique({
      where: {
        thesisStudentId_date: {
          thesisStudentId: booking.thesisStudentId,
          date: booking.date,
        },
      },
    });
    const dosenAdded = Boolean(
      booking.addedByDosenAt || booking.extraFillUntil,
    );
    const deadline = dosenAdded
      ? dosenAddedFillDeadline(
          booking,
          sessionInstant(booking.date, exception?.endTime ?? activity.endTime),
        )
      : fillDeadline(
          booking,
          occurrenceStartInstant(
            booking.date,
            effectiveStartTime(activity, exception),
          ),
        );
    if (!progress && Date.now() >= deadline.getTime()) {
      throw new BadRequestException(
        'Batas pengisian riwayat untuk jadwal ini sudah lewat, jadi pembatalan tidak bisa dibatalkan. Tambahkan mahasiswa lagi lewat "Input Mahasiswa".',
      );
    }

    const previous = {
      noShowAt: booking.noShowAt,
      cancelledAt: booking.cancelledAt,
      cancelledReason: booking.cancelledReason,
    };
    const [claimed] = await this.prisma.$transaction([
      // Guarded on the same state so two quick clicks restore exactly once.
      this.prisma.scheduleBooking.updateMany({
        where: {
          id: bookingId,
          noShowAt: { not: null },
          autoCancelledAt: null,
        },
        data: { noShowAt: null, cancelledAt: null, cancelledReason: null },
      }),
      // Only the riwayat that went down with this very cancellation.
      this.prisma.thesisProgress.updateMany({
        where: {
          thesisStudentId: booking.thesisStudentId,
          date: booking.date,
          cancelledAt: booking.cancelledAt,
        },
        data: { cancelledAt: null },
      }),
    ]);
    if (claimed.count === 0) {
      throw new BadRequestException('Jadwal ini tidak sedang dibatalkan.');
    }

    // A seat taken in the meantime may have filled the quota: a dosen-added
    // seat sits outside it, any other must fit back in.
    if (!booking.addedByDosenAt) {
      const quotas = effectiveQuotas(activity, exception);
      const seatMode = bookingSeatMode(
        activity.bimbinganMode,
        booking.seatMode,
      );
      await this.assertWithinSeatQuota(
        {
          activityId,
          activityMode: activity.bimbinganMode,
          date: booking.date,
          seatMode,
          quota: seatMode === 'async' ? quotas.async : quotas.luring,
        },
        async () => {
          await this.prisma.scheduleBooking.update({
            where: { id: bookingId },
            data: previous,
          });
          await this.prisma.thesisProgress.updateMany({
            where: {
              thesisStudentId: booking.thesisStudentId,
              date: booking.date,
              cancelledAt: null,
            },
            data: { cancelledAt: previous.cancelledAt },
          });
        },
      );
    }
    return { success: true };
  }

  /** Resolves a NIM to the student a dosen is about to add to a session. */
  async lookupStudentByNim(nim: string) {
    const cleanNim = nim?.trim();
    if (!cleanNim) {
      throw new BadRequestException('NIM wajib diisi.');
    }
    const student = await this.prisma.thesisStudent.findUnique({
      where: { nim: cleanNim },
    });
    if (!student) {
      throw new NotFoundException(
        'Mahasiswa dengan NIM tersebut tidak ditemukan.',
      );
    }
    return {
      id: student.id,
      nim: student.nim,
      name: student.name,
      scheme: student.scheme,
      status: student.status,
      hasEmail: Boolean(student.email),
    };
  }

  /**
   * Adds one student to a Bimbingan session by hand — for someone left behind
   * because the slot's quota was full, or (for a session that already took
   * place, today or on any earlier date) to record an attendance after the
   * fact. The seat is extra: it needs no free quota and takes none from
   * anyone else. The student is emailed and has 24 hours from now to fill the
   * riwayat; if they don't, the regular no-show sweep voids the booking, so
   * the date counts as no bimbingan.
   *
   * For a session that has already ended, that 24 hours is also recorded as
   * the booking's fill window (lateFillGrantedAt/lateFillUntil, the late-fill
   * fields), so the riwayat flow closes the date on time and the entry can
   * only be completed within it — exactly like a dosen-granted late-fill.
   */
  async addExtraBooking(
    activityId: string,
    date: string,
    nim: string,
    requestedSeatMode?: SeatMode,
  ) {
    if (!isCalendarDate(date)) {
      throw new BadRequestException('Tanggal tidak valid.');
    }
    const activity = await this.findOneAny(activityId);
    if (activity.category !== 'Bimbingan') {
      throw new BadRequestException(
        'Mahasiswa hanya bisa ditambahkan ke jadwal Bimbingan.',
      );
    }
    // Still outside the quota, but a hybrid seat needs a mode (Sync Luring
    // unless the dosen picks Async); any other session refuses one.
    const seatMode = resolveSeatMode(
      activity.bimbinganMode,
      requestedSeatMode,
      'sync_luring',
    );
    const day = dateAtUtcMidnight(date);
    const dayKeyStr = dateKey(day);
    const anchor = dateAtUtcMidnight(activity.startDate);
    const weeksFromStart = Math.round(
      (day.getTime() - anchor.getTime()) / (7 * DAY_MS),
    );
    const isOccurrence =
      isoDayOfWeek(day) === activity.dayOfWeek &&
      weeksFromStart >= 0 &&
      weeksFromStart < activity.recurrenceWeeks &&
      Math.abs(
        day.getTime() - (anchor.getTime() + weeksFromStart * 7 * DAY_MS),
      ) <
        7 * DAY_MS;
    if (!isOccurrence) {
      throw new BadRequestException(
        'Tanggal ini bukan jadwal sesi bimbingan tersebut.',
      );
    }
    const exception = activity.exceptions.find(
      (item) => dateKey(item.date) === dayKeyStr,
    );
    if (exception?.cancelled) {
      throw new BadRequestException('Tanggal ini sedang dibatalkan');
    }

    const student = await this.prisma.thesisStudent.findUnique({
      where: { nim: nim.trim() },
    });
    if (!student) {
      throw new NotFoundException(
        'Mahasiswa dengan NIM tersebut tidak ditemukan.',
      );
    }
    if (student.status === FINISHED_STATUS) {
      throw new BadRequestException(
        'Bimbingan mahasiswa ini sudah selesai, jadi tidak bisa ditambahkan ke jadwal.',
      );
    }

    const now = new Date();
    const endTime = exception?.endTime ?? activity.endTime;
    const sessionEnd = sessionInstant(day, endTime);
    const sessionEnded = now >= sessionEnd;
    // 24h from now for an ended session, otherwise 24h after it ends.
    const fillUntil = new Date(
      Math.max(now.getTime(), sessionEnd.getTime()) +
        DOSEN_ADDED_FILL_WINDOW_MS,
    );
    const existing = await this.prisma.scheduleBooking.findUnique({
      where: {
        scheduleActivityId_date_thesisStudentId: {
          scheduleActivityId: activityId,
          date: day,
          thesisStudentId: student.id,
        },
      },
    });
    const extraFields = extraSeatFields(now, fillUntil, sessionEnded, seatMode);
    let booking: { id: string };
    if (existing && !existing.noShowAt) {
      throw new BadRequestException(
        'Mahasiswa ini sudah terdaftar pada tanggal ini',
      );
    }
    // Joining a manual session follows the manual rule: one live session
    // per student per date.
    if (activity.isManual) {
      await this.assertNoLiveSessionOn(day, [student], activityId);
    }
    if (existing) {
      // Left behind by an earlier cancel (auto or by the dosen): bring that
      // same booking back rather than fighting its unique key.
      booking = await this.prisma.scheduleBooking.update({
        where: { id: existing.id },
        data: {
          ...extraFields,
          noShowAt: null,
          cancelledAt: null,
          cancelledReason: null,
          // An old switch must not resurface in the admin bell.
          seatModeChangedAt: null,
        },
        include: { thesisStudent: true },
      });
      await this.prisma.thesisProgress.updateMany({
        where: { thesisStudentId: student.id, date: day },
        data: { cancelledAt: null },
      });
    } else {
      booking = await this.prisma.scheduleBooking
        .create({
          data: {
            scheduleActivityId: activityId,
            date: day,
            thesisStudentId: student.id,
            ...extraFields,
          },
          include: { thesisStudent: true },
        })
        .catch((error: unknown) => {
          // Two adds of the same student racing past the lookup above (a
          // double click, two tabs): the unique key lets exactly one through.
          // Without this the loser surfaced as a raw 500.
          if (isUniqueViolation(error)) {
            throw new BadRequestException(
              'Mahasiswa ini sudah terdaftar pada tanggal ini',
            );
          }
          throw error;
        });
    }

    let emailed = false;
    if (student.email) {
      emailed = true;
      void this.mailer
        .notifyStudentExtraBooking({
          to: student.email,
          locale: student.locale,
          studentName: student.name || student.nim,
          date: dayKeyStr,
          startTime: effectiveStartTime(activity, exception),
          endTime: exception?.endTime ?? activity.endTime,
          location: exception?.location ?? activity.location,
          bimbinganMode: effectiveBookingMode(activity.bimbinganMode, seatMode),
          until: fillUntil,
          past: sessionEnded,
        })
        .catch(() => {});
    }
    return {
      bookingId: booking.id,
      studentName: student.name || student.nim,
      fillUntil: fillUntil.toISOString(),
      emailed,
      sessionEnded,
    };
  }

  /**
   * "Catat bimbingan manual": the dosen records a bimbingan on any date —
   * past, today or future — whether or not a session exists then, and
   * whatever the quotas. A one-off ScheduleActivity is created (isManual,
   * unpublished, no recurrence, quota 0) together with an extra seat for
   * every chosen student, in one write; the regular extra-seat rules then
   * apply exactly as in addExtraBooking: 24h to fill the riwayat, and for a
   * session that has already ended that 24h is a fill window on the riwayat
   * itself. A student may hold only one live session per date, so a
   * student already on a session that day is refused (400), checked before
   * and recounted after the write so a double submit cannot slip through.
   */
  async createManualSession(dto: CreateManualSessionDto) {
    if (!isCalendarDate(dto.date)) {
      throw new BadRequestException('Tanggal tidak valid.');
    }
    if (dto.endTime <= dto.startTime) {
      throw new BadRequestException('Jam selesai harus setelah jam mulai.');
    }
    const seatMode = resolveSeatMode(
      dto.bimbinganMode,
      dto.seatMode,
      'sync_luring',
    );
    const nims = [
      ...new Set((dto.nims ?? []).map((nim) => nim.trim()).filter(Boolean)),
    ];
    if (nims.length === 0) {
      throw new BadRequestException('Pilih minimal satu mahasiswa.');
    }
    const students = await this.prisma.thesisStudent.findMany({
      where: { nim: { in: nims } },
    });
    const missing = nims.find(
      (nim) => !students.some((student) => student.nim === nim),
    );
    if (missing) {
      throw new NotFoundException(
        `Mahasiswa dengan NIM ${missing} tidak ditemukan.`,
      );
    }
    const finished = students.find(
      (student) => student.status === FINISHED_STATUS,
    );
    if (finished) {
      throw new BadRequestException(
        `Bimbingan ${finished.name || finished.nim} sudah selesai, jadi tidak bisa ditambahkan ke jadwal.`,
      );
    }

    const day = dateAtUtcMidnight(dto.date);
    await this.assertNoLiveSessionOn(day, students);

    const now = new Date();
    const sessionEnd = sessionInstant(day, dto.endTime);
    const sessionEnded = now >= sessionEnd;
    // 24h from now for an ended session, otherwise 24h after it ends.
    const fillUntil = new Date(
      Math.max(now.getTime(), sessionEnd.getTime()) +
        DOSEN_ADDED_FILL_WINDOW_MS,
    );
    const hybrid = isHybrid(dto.bimbinganMode);
    const location = dto.location?.trim() || null;
    const activity = await this.prisma.scheduleActivity.create({
      data: {
        title: MANUAL_SESSION_TITLE,
        category: 'Bimbingan',
        dayOfWeek: isoDayOfWeek(day),
        startTime: dto.startTime,
        endTime: dto.endTime,
        location,
        startDate: day,
        recurrenceWeeks: 1,
        published: false,
        quota: 0,
        asyncQuota: hybrid ? 0 : null,
        bimbinganMode: dto.bimbinganMode,
        isManual: true,
        manualNote: dto.note?.trim() || null,
        bookings: {
          create: students.map((student) => ({
            date: day,
            thesisStudentId: student.id,
            ...extraSeatFields(now, fillUntil, sessionEnded, seatMode),
          })),
        },
      },
      include: { bookings: true },
    });

    // Recount now that the rows exist: two submits for the same student and
    // date can both pass the check above. The whole session is undone.
    const clash = await this.prisma.scheduleBooking.groupBy({
      by: ['thesisStudentId'],
      where: {
        thesisStudentId: { in: students.map((student) => student.id) },
        date: day,
        noShowAt: null,
        scheduleActivity: { category: 'Bimbingan' },
      },
      _count: { _all: true },
    });
    const doubled = clash.find((row) => row._count._all > 1);
    if (doubled) {
      await this.prisma.scheduleActivity.delete({ where: { id: activity.id } });
      const student = students.find(
        (item) => item.id === doubled.thesisStudentId,
      );
      throw new BadRequestException(
        `${student?.name || student?.nim} sudah terdaftar pada sesi bimbingan tanggal ini.`,
      );
    }

    const results = students.map((student) => {
      const booking = activity.bookings.find(
        (item) => item.thesisStudentId === student.id,
      );
      const emailed = Boolean(student.email);
      if (student.email) {
        void this.mailer
          .notifyStudentExtraBooking({
            to: student.email,
            locale: student.locale,
            studentName: student.name || student.nim,
            date: dto.date,
            startTime: dto.startTime,
            endTime: dto.endTime,
            location,
            bimbinganMode: effectiveBookingMode(dto.bimbinganMode, seatMode),
            until: fillUntil,
            past: sessionEnded,
          })
          .catch(() => {});
      }
      return {
        bookingId: booking?.id ?? null,
        studentName: student.name || student.nim,
        emailed,
      };
    });
    return {
      activityId: activity.id,
      date: dto.date,
      sessionEnded,
      fillUntil: fillUntil.toISOString(),
      students: results,
    };
  }

  /** One live bimbingan session per student per date (the riwayat is per
   * date): refuses a student who already holds a seat that day on another
   * session. A voided (auto-cancelled or dosen-cancelled) booking does not
   * count. */
  private async assertNoLiveSessionOn(
    day: Date,
    students: { id: string; nim: string; name: string | null }[],
    exceptActivityId?: string,
  ) {
    const taken = await this.prisma.scheduleBooking.findFirst({
      where: {
        thesisStudentId: { in: students.map((student) => student.id) },
        date: day,
        noShowAt: null,
        scheduleActivity: { category: 'Bimbingan' },
        ...(exceptActivityId
          ? { scheduleActivityId: { not: exceptActivityId } }
          : {}),
      },
    });
    if (taken) {
      const student = students.find(
        (item) => item.id === taken.thesisStudentId,
      );
      throw new BadRequestException(
        `${student?.name || student?.nim} sudah terdaftar pada sesi bimbingan tanggal ini.`,
      );
    }
  }

  /**
   * Bimbingan sessions in [from, to) for the admin "add a student to a
   * session" picker: every published occurrence (full or not, past or
   * future), cancelled dates left out, each with its occupancy and the
   * students already holding a live seat (so the picker can grey them out).
   * Built on expandOccurrences, the same expansion the calendar uses.
   */
  async listAdminSessions(fromValue: string, toValue: string) {
    if (!isCalendarDate(fromValue) || !isCalendarDate(toValue)) {
      throw new BadRequestException('Tanggal tidak valid.');
    }
    const from = dateAtUtcMidnight(fromValue);
    const to = dateAtUtcMidnight(toValue);
    if (from >= to) {
      throw new BadRequestException(
        'Tanggal akhir harus setelah tanggal awal.',
      );
    }
    if (to.getTime() - from.getTime() > ADMIN_SESSIONS_MAX_DAYS * DAY_MS) {
      throw new BadRequestException(
        `Rentang tanggal maksimal ${ADMIN_SESSIONS_MAX_DAYS} hari.`,
      );
    }

    // Manual sessions are listed too (labelled), so the dosen can add another
    // student to one; they are never published, so they need their own term.
    const activities = await this.prisma.scheduleActivity.findMany({
      where: {
        category: 'Bimbingan',
        startDate: { lt: to },
        OR: [{ published: true }, { isManual: true }],
      },
      orderBy: [{ order: 'asc' }, { startTime: 'asc' }],
      include: { exceptions: true, bookings: true },
    });
    const now = Date.now();
    return activities
      .flatMap((activity) =>
        expandOccurrences(activity, from, to)
          // A per-date override can turn one date into something else.
          .filter((occurrence) => occurrence.category === 'Bimbingan')
          .map((occurrence) => {
            const date = occurrence.start.slice(0, 10);
            const live = activity.bookings.filter(
              (booking) =>
                dateKey(booking.date) === date &&
                !booking.noShowAt &&
                !booking.cancelledAt,
            );
            return {
              activityId: activity.id,
              date,
              title: occurrence.title,
              startTime: occurrence.start.slice(11, 16),
              endTime: occurrence.end.slice(11, 16),
              location: occurrence.location,
              bimbinganMode: occurrence.bimbinganMode,
              quota: occurrence.quota,
              asyncQuota: occurrence.asyncQuota,
              bookedCount: occurrence.bookedCount,
              bookedCountLuring: occurrence.bookedCountLuring,
              bookedCountAsync: occurrence.bookedCountAsync,
              extraCount: live.filter((booking) => booking.addedByDosenAt)
                .length,
              started: now >= new Date(occurrence.start).getTime(),
              ended: now >= new Date(occurrence.end).getTime(),
              bookedStudentIds: live.map((booking) => booking.thesisStudentId),
              manual: activity.isManual,
              note: activity.manualNote,
              fillDeadlineHours: occurrence.fillDeadlineHours,
              fillReminderHours: occurrence.fillReminderHours,
              sessionReminderHours: occurrence.sessionReminderHours,
            };
          }),
      )
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.startTime.localeCompare(b.startTime),
      );
  }

  /** A student whose bimbingan the dosen has closed ("Selesai") can no
   * longer book, list or cancel sessions — same rule as every other
   * self-service path (see ThesisStudentsService.findByEmail). */
  /** A student whose bimbingan booking is blocked cannot take a new seat. */
  private assertBimbinganNotBlocked(student: {
    bimbinganBlockedAt: Date | null;
    bimbinganBlockedUntil: Date | null;
    bimbinganBlockPermanent: boolean;
  }) {
    const block = activeBlock(student);
    if (!block) return;
    throw new ForbiddenException(
      block.kind === 'permanent'
        ? 'Pendaftaran jadwal bimbingan kamu diblokir karena dua jadwal berturut-turut dibatalkan otomatis. Hubungi dosen pembimbing untuk membuka blokir.'
        : 'Pendaftaran jadwal bimbingan kamu sedang diblokir sementara karena jadwal sebelumnya dibatalkan otomatis. Lihat keterangan di halaman Jadwal Bimbingan.',
    );
  }

  /**
   * Booking closes 24 hours before the session (after that the riwayat could
   * not be filled in time); an async session stays open until it ends.
   */
  private assertBookingStillOpen(
    activity: {
      bimbinganMode: string | null;
      startTime: string;
      endTime: string;
      fillDeadlineHours?: number | null;
    },
    exception:
      | {
          startTime?: string | null;
          endTime?: string | null;
          fillDeadlineHours?: number | null;
        }
      | undefined,
    day: Date,
  ) {
    const startTime = exception?.startTime ?? activity.startTime;
    const endTime = exception?.endTime ?? activity.endTime;
    const deadlineHours =
      exception?.fillDeadlineHours ??
      activity.fillDeadlineHours ??
      FILL_DEADLINE_HOURS;
    const closesAt = bookingClosesAt(
      occurrenceStartInstant(day, startTime),
      occurrenceStartInstant(day, endTime),
      activity.bimbinganMode,
      deadlineHours,
    );
    if (Date.now() >= closesAt.getTime()) {
      throw new BadRequestException(
        `Pendaftaran jadwal ini sudah ditutup karena Riwayat Bimbingan wajib diisi paling lambat ${deadlineHours} jam sebelum jadwal dimulai. Pilih jadwal lain.`,
      );
    }
  }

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
  async selfBook(
    activityId: string,
    date: string,
    email: string,
    inviteNims?: string[],
    seatMode?: SeatMode,
  ) {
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
    this.assertBimbinganNotBlocked(student);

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
    // Never offered anywhere, but refused here too: an id is not a way in.
    if (activity.isManual) {
      throw new BadRequestException(MANUAL_SESSION_NOT_BOOKABLE);
    }

    // A Bimbingan slot with no quota configured isn't actually open yet —
    // the admin hasn't confirmed it. Self-booking must stay blocked until
    // a quota is set (the H-2 reminder above nudges the admin to do so);
    // this mirrors the "Jadwal Tersedia" list, which already hides these. A
    // hybrid slot needs both its Sync Luring and its Async quota set.
    const dayKeyStr = dateKey(day);
    const exception = activity.exceptions.find(
      (item) => dateKey(item.date) === dayKeyStr,
    );
    if (
      !isSlotOpen(activity.bimbinganMode, effectiveQuotas(activity, exception))
    ) {
      throw new BadRequestException(
        'Kuota bimbingan untuk tanggal ini belum diatur dosen pembimbing. Coba lagi nanti atau konfirmasi langsung via WhatsApp.',
      );
    }
    // The riwayat is due 24 hours before the session, so a seat can only be
    // taken until then: a booking made later could never meet the deadline.
    this.assertBookingStillOpen(activity, exception, day);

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
        // A session the dosen added doesn't use up the student's own picks.
        addedByDosenAt: null,
      },
    });
    if (weeklyCount >= SELF_BOOK_WEEKLY_LIMIT) {
      throw new BadRequestException(
        `Maksimal ${SELF_BOOK_WEEKLY_LIMIT} kali pemilihan jadwal bimbingan dalam 1 minggu yang sama.`,
      );
    }

    // addBooking() is the seat-mode gate: it refuses a mode on a
    // non-hybrid session and requires one on a hybrid session.
    const booking = await this.addBooking(activityId, {
      date,
      thesisStudentId: student.id,
      seatMode,
    });

    // Capstone-only, and silently ignored (rather than rejected) for a
    // Reguler student who somehow sends inviteNims — the booking itself has
    // already succeeded by this point regardless.
    let invites: {
      sent: string[];
      skipped: { nim: string; reason: string }[];
    } | null = null;
    if (student.scheme === 'Capstone' && inviteNims?.length) {
      invites = await this.createBookingInvites(
        booking,
        student,
        activity,
        exception,
        inviteNims,
      );
    }

    return invites ? { ...booking, invites } : booking;
  }

  /**
   * Capstone-only: after the host's own booking above has succeeded, invite
   * up to MAX_INVITES_PER_BOOKING teammates (also Capstone) onto that same
   * sitting. A teammate who can't be invited (not found, not Capstone, no
   * email on file, already booked/invited for this date) is skipped with a
   * reason rather than failing the whole booking.
   */
  private async createBookingInvites(
    hostBooking: ScheduleBooking,
    host: { id: string; nim: string; name: string | null },
    activity: Pick<
      ScheduleActivity,
      'title' | 'startTime' | 'endTime' | 'location' | 'bimbinganMode'
    >,
    exception:
      Pick<ScheduleException, 'startTime' | 'endTime' | 'location'> | undefined,
    nims: string[],
  ): Promise<{ sent: string[]; skipped: { nim: string; reason: string }[] }> {
    const uniqueNims = Array.from(
      new Set(nims.map((nim) => nim.trim()).filter(Boolean)),
    ).slice(0, MAX_INVITES_PER_BOOKING);

    const sent: string[] = [];
    const skipped: { nim: string; reason: string }[] = [];

    for (const nim of uniqueNims) {
      if (nim === host.nim) {
        skipped.push({ nim, reason: 'Tidak bisa mengundang diri sendiri.' });
        continue;
      }
      const invitee = await this.prisma.thesisStudent.findUnique({
        where: { nim },
      });
      if (!invitee) {
        skipped.push({ nim, reason: 'NIM tidak ditemukan.' });
        continue;
      }
      if (invitee.scheme !== 'Capstone') {
        skipped.push({ nim, reason: 'Bukan mahasiswa skema Capstone.' });
        continue;
      }
      if (!invitee.email) {
        skipped.push({
          nim,
          reason: 'Belum ada email terdaftar untuk mahasiswa ini.',
        });
        continue;
      }
      const alreadyBooked = await this.prisma.scheduleBooking.findUnique({
        where: {
          scheduleActivityId_date_thesisStudentId: {
            scheduleActivityId: hostBooking.scheduleActivityId,
            date: hostBooking.date,
            thesisStudentId: invitee.id,
          },
        },
      });
      if (alreadyBooked) {
        skipped.push({ nim, reason: 'Sudah terdaftar pada sesi ini.' });
        continue;
      }
      const existingInvite = await this.prisma.scheduleBookingInvite.findUnique(
        {
          where: {
            hostBookingId_invitedStudentId: {
              hostBookingId: hostBooking.id,
              invitedStudentId: invitee.id,
            },
          },
        },
      );
      if (existingInvite) {
        skipped.push({ nim, reason: 'Sudah pernah diundang untuk sesi ini.' });
        continue;
      }

      const token = generateBookingInviteToken();
      await this.prisma.scheduleBookingInvite.create({
        data: {
          hostBookingId: hostBooking.id,
          invitedStudentId: invitee.id,
          tokenHash: hashBookingInviteToken(token),
        },
      });
      sent.push(nim);

      // Fire-and-forget, like every other notification in this codebase —
      // a flaky SMTP server must not fail a booking that has already
      // succeeded and whose invite row already exists.
      void this.mailer
        .notifyStudentGroupInvite({
          to: invitee.email,
          locale: invitee.locale,
          inviterName: host.name || host.nim,
          date: dateKey(hostBooking.date),
          startTime: exception?.startTime ?? activity.startTime,
          endTime: exception?.endTime ?? activity.endTime,
          location: exception?.location ?? activity.location,
          bimbinganMode: effectiveBookingMode(
            activity.bimbinganMode,
            hostBooking.seatMode,
          ),
          token,
        })
        .catch(() => undefined);
    }

    return { sent, skipped };
  }

  /**
   * Reads one invite by its raw (unhashed) token, for the public
   * confirmation page — never mutates anything, so simply opening the
   * emailed link is always safe.
   */
  async getBookingInvite(token: string) {
    const invite = await this.prisma.scheduleBookingInvite.findUnique({
      where: { tokenHash: hashBookingInviteToken(token) },
      include: {
        hostBooking: {
          include: { thesisStudent: true, scheduleActivity: true },
        },
        invitedStudent: true,
      },
    });
    if (!invite) {
      throw new NotFoundException(
        'Undangan tidak ditemukan atau sudah kedaluwarsa.',
      );
    }
    const { hostBooking } = invite;
    return {
      status: invite.status,
      inviterName:
        hostBooking.thesisStudent.name || hostBooking.thesisStudent.nim,
      invitedName: invite.invitedStudent.name || invite.invitedStudent.nim,
      date: dateKey(hostBooking.date),
      startTime: hostBooking.scheduleActivity.startTime,
      endTime: hostBooking.scheduleActivity.endTime,
      location: hostBooking.scheduleActivity.location,
      bimbinganMode: hostBooking.scheduleActivity.bimbinganMode,
      // The teammate takes the host's kind of seat; null unless hybrid.
      seatMode: bookingSeatMode(
        hostBooking.scheduleActivity.bimbinganMode,
        hostBooking.seatMode,
      ),
    };
  }

  /**
   * Accept/decline a booking invite via its token — no login required, the
   * token itself is the authentication (same trust model as the admin
   * password-reset link). Declining leaves the host's own booking exactly
   * as it was, per product decision: a teammate backing out never touches
   * anyone else's booking.
   */
  async respondToBookingInvite(token: string, action: 'accept' | 'decline') {
    const invite = await this.prisma.scheduleBookingInvite.findUnique({
      where: { tokenHash: hashBookingInviteToken(token) },
      include: {
        hostBooking: {
          include: { thesisStudent: true, scheduleActivity: true },
        },
        invitedStudent: true,
      },
    });
    if (!invite) {
      throw new NotFoundException(
        'Undangan tidak ditemukan atau sudah kedaluwarsa.',
      );
    }
    if (invite.status !== 'Pending') {
      throw new BadRequestException('Undangan ini sudah direspons sebelumnya.');
    }

    if (action === 'decline') {
      await this.prisma.scheduleBookingInvite.update({
        where: { id: invite.id },
        data: { status: 'Declined', respondedAt: new Date() },
      });
      this.notifyInviter(invite, false);
      return { status: 'Declined' as const };
    }

    this.assertGuidanceOpen(invite.invitedStudent);
    this.assertBimbinganNotBlocked(invite.invitedStudent);
    const { hostBooking } = invite;
    if (dateAtUtcMidnight(hostBooking.date) < dateAtUtcMidnight(new Date())) {
      throw new BadRequestException('Sesi ini sudah lewat.');
    }
    const hostException = await this.prisma.scheduleException.findUnique({
      where: {
        scheduleActivityId_date: {
          scheduleActivityId: hostBooking.scheduleActivityId,
          date: hostBooking.date,
        },
      },
    });
    this.assertBookingStillOpen(
      hostBooking.scheduleActivity,
      hostException ?? undefined,
      hostBooking.date,
    );

    // Already booked this exact date some other way (e.g. self-booked in
    // the meantime) — treat that as the accept having already taken effect
    // rather than trying to book (and double-charging the quota for) a
    // seat the invitee already holds. Otherwise this goes through the
    // normal quota gate in addBooking() and can fail with "Kuota sudah
    // penuh" (or the per-mode one for a hybrid seat) — a real failure that must reach the caller, not be papered
    // over: the invite stays Pending so the student sees why it didn't go
    // through and can decide what to do next.
    const existingBooking = await this.prisma.scheduleBooking.findUnique({
      where: {
        scheduleActivityId_date_thesisStudentId: {
          scheduleActivityId: hostBooking.scheduleActivityId,
          date: hostBooking.date,
          thesisStudentId: invite.invitedStudentId,
        },
      },
    });
    if (!existingBooking) {
      // The teammate joins the host's sitting, so they take the same kind of
      // seat — and none at all unless the session is (still) hybrid.
      await this.addBooking(
        hostBooking.scheduleActivityId,
        {
          date: dateKey(hostBooking.date),
          thesisStudentId: invite.invitedStudentId,
          seatMode:
            bookingSeatMode(
              hostBooking.scheduleActivity.bimbinganMode,
              hostBooking.seatMode,
            ) ?? undefined,
        },
        { originInviteId: invite.id },
      );
    }

    await this.prisma.scheduleBookingInvite.update({
      where: { id: invite.id },
      data: { status: 'Accepted', respondedAt: new Date() },
    });
    this.notifyInviter(invite, true);
    return { status: 'Accepted' as const };
  }

  private notifyInviter(
    invite: {
      invitedStudent: { name: string | null; nim: string; locale: string };
      hostBooking: {
        date: Date;
        thesisStudent: { email: string | null; locale: string };
      };
    },
    accepted: boolean,
  ) {
    const inviterEmail = invite.hostBooking.thesisStudent.email;
    if (!inviterEmail) return;
    void this.mailer
      .notifyStudentGroupInviteResponse({
        to: inviterEmail,
        locale: invite.hostBooking.thesisStudent.locale,
        teammateName: invite.invitedStudent.name || invite.invitedStudent.nim,
        accepted,
        date: dateKey(invite.hostBooking.date),
      })
      .catch(() => undefined);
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

    // Every booking on the slots the student holds, to number them: one read
    // instead of one count per booking.
    const slotBookings = bookings.length
      ? await this.prisma.scheduleBooking.findMany({
          where: {
            scheduleActivityId: {
              in: [...new Set(bookings.map((b) => b.scheduleActivityId))],
            },
            date: { in: [...new Set(bookings.map((b) => b.date))] },
          },
          select: {
            id: true,
            scheduleActivityId: true,
            date: true,
            seatMode: true,
            seatModeChangedAt: true,
            createdAt: true,
            noShowAt: true,
            cancelledAt: true,
            addedByDosenAt: true,
          },
        })
      : [];

    return Promise.all(
      bookings.map(async (booking) => {
        const activity = booking.scheduleActivity;
        const bookingDateKey = dateKey(booking.date);
        const exception = activity.exceptions.find(
          (item) => dateKey(item.date) === bookingDateKey,
        );

        const mode = bookingSeatMode(activity.bimbinganMode, booking.seatMode);
        const baseQuotas = effectiveQuotas(activity, exception);
        const hybrid = isHybrid(activity.bimbinganMode);
        const sameSlot = slotBookings.filter(
          (other) =>
            other.scheduleActivityId === activity.id &&
            dateKey(other.date) === bookingDateKey,
        );
        const extraLuring = hybrid
          ? sameSlot.filter(
              (other) =>
                isLiveExtraSeat(other) &&
                bookingSeatMode(activity.bimbinganMode, other.seatMode) ===
                  'sync_luring',
            ).length
          : sameSlot.filter((other) => isLiveExtraSeat(other)).length;
        const extraAsync = hybrid
          ? sameSlot.filter(
              (other) =>
                isLiveExtraSeat(other) &&
                bookingSeatMode(activity.bimbinganMode, other.seatMode) ===
                  'async',
            ).length
          : 0;
        const quotas = effectiveQuotasWithExtra(
          baseQuotas,
          { luring: extraLuring, async: extraAsync },
          activity.bimbinganMode,
        );

        // Registration order: position among the active seats of the same
        // mode (hybrid) or the same slot (everything else), earliest first
        // and by id on a tie. A hybrid seat ranks by when it took its current
        // mode (seatModeChangedAt, else createdAt). A session that no longer holds a seat
        // (cancelled, auto-cancelled, or added by the dosen) has no place.
        let order = 0;
        if (isActiveSeat(booking)) {
          const ranked = slotBookings
            .filter(
              (other) =>
                other.scheduleActivityId === activity.id &&
                dateKey(other.date) === bookingDateKey &&
                isActiveSeat(other) &&
                bookingSeatMode(activity.bimbinganMode, other.seatMode) ===
                  mode,
            )
            .sort(
              (x, y) =>
                seatTakenAt(activity.bimbinganMode, x).getTime() -
                  seatTakenAt(activity.bimbinganMode, y).getTime() ||
                (x.id < y.id ? -1 : x.id > y.id ? 1 : 0),
            );
          order = ranked.findIndex((other) => other.id === booking.id) + 1;
        }

        // The student can still move between modes until the session
        // starts, same rule as switchSeatMode().
        const startsAt = occurrenceStartInstant(
          booking.date,
          effectiveStartTime(activity, exception),
        );
        const switchableUntil =
          mode !== null &&
          !booking.noShowAt &&
          !booking.cancelledAt &&
          !exception?.cancelled &&
          new Date() < startsAt
            ? startsAt.toISOString()
            : null;

        // Capstone-only, both directions: teammates who accepted *this*
        // student's own invite, and — if this booking itself came from
        // accepting someone else's invite — who that inviter was.
        const hostedInvites = await this.prisma.scheduleBookingInvite.findMany({
          where: { hostBookingId: booking.id, status: 'Accepted' },
          include: { invitedStudent: true },
        });
        const teammates = hostedInvites.map((invite) => ({
          name: invite.invitedStudent.name || invite.invitedStudent.nim,
          nim: invite.invitedStudent.nim,
        }));
        let invitedByName: string | null = null;
        if (booking.originInviteId) {
          const origin = await this.prisma.scheduleBookingInvite.findUnique({
            where: { id: booking.originInviteId },
            include: { hostBooking: { include: { thesisStudent: true } } },
          });
          invitedByName = origin
            ? origin.hostBooking.thesisStudent.name ||
              origin.hostBooking.thesisStudent.nim
            : null;
        }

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
          // Set when the dosen cancelled this session (vs. the automatic
          // no-riwayat cancel above); the reason is shown beside it.
          cancelledAt: booking.cancelledAt
            ? booking.cancelledAt.toISOString()
            : null,
          cancelledReason: booking.cancelledReason,
          // Set once the dosen has granted the one-time 24-hour late-fill for
          // this (auto-cancelled) booking; the student's riwayat form opens
          // that date until then.
          lateFillUntil: booking.lateFillUntil
            ? booking.lateFillUntil.toISOString()
            : null,
          // A seat the dosen added by hand: the riwayat for this date can be
          // filled until then (24h after the session ends, or after the add
          // for a session that had already ended).
          fillUntil:
            booking.addedByDosenAt && !booking.noShowAt
              ? dosenAddedFillDeadline(
                  booking,
                  sessionInstant(
                    booking.date,
                    exception?.endTime ?? activity.endTime,
                  ),
                ).toISOString()
              : null,
          // Recorded by hand by the dosen: shown as "Manual".
          isManual: activity.isManual,
          bimbinganMode: activity.bimbinganMode,
          seatMode: mode,
          order,
          quota: mode === 'async' ? quotas.async : quotas.luring,
          asyncQuota: mode === null ? null : quotas.async,
          fillDeadlineHours: booking.fillDeadlineHours,
          fillReminderHours: booking.fillReminderHours,
          sessionReminderHours: resolveBookingSessionReminderHours(booking),
          switchableUntil,
          teammates,
          invitedByName,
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

  /**
   * A student moves their own booking on a hybrid session between Sync Luring
   * and Async, up to the moment the session starts. Ownership is checked the
   * same way as selfCancelBooking (someone else's booking is a 404). Moving to
   * Async is always allowed, even past the Async quota; moving to Sync Luring
   * needs a free luring seat, except for a booking the dosen added by hand,
   * which never held a quota seat.
   */
  async switchSeatMode(bookingId: string, email: string, seatMode: SeatMode) {
    const normalizedEmail = email.trim().toLowerCase();
    const [booking, student] = await Promise.all([
      this.prisma.scheduleBooking.findUnique({
        where: { id: bookingId },
        include: {
          scheduleActivity: { include: { exceptions: true, bookings: true } },
        },
      }),
      this.prisma.thesisStudent.findUnique({
        where: { email: normalizedEmail },
      }),
    ]);
    if (!booking || !student || booking.thesisStudentId !== student.id) {
      throw new NotFoundException(`Booking "${bookingId}" not found`);
    }
    this.assertGuidanceOpen(student);

    const activity = booking.scheduleActivity;
    if (!isHybrid(activity.bimbinganMode)) {
      throw new BadRequestException(SEAT_MODE_ONLY_FOR_HYBRID);
    }
    if (booking.noShowAt || booking.cancelledAt) {
      throw new BadRequestException(
        'Sesi yang sudah dibatalkan tidak bisa diganti modenya.',
      );
    }
    const dayKeyStr = dateKey(booking.date);
    const exception = activity.exceptions.find(
      (item) => dateKey(item.date) === dayKeyStr,
    );
    if (exception?.cancelled) {
      throw new BadRequestException('Tanggal ini sedang dibatalkan');
    }
    const now = new Date();
    const startTime = effectiveStartTime(activity, exception);
    if (now >= occurrenceStartInstant(booking.date, startTime)) {
      throw new BadRequestException(
        'Mode bimbingan hanya bisa diganti sebelum sesi dimulai.',
      );
    }
    const current = bookingSeatMode(activity.bimbinganMode, booking.seatMode);
    if (current === seatMode) {
      throw new BadRequestException('Kamu sudah memakai mode ini.');
    }

    const quotas = effectiveQuotas(activity, exception);
    // A dosen-added booking sits outside the quota in either mode.
    const takesLuringSeat =
      seatMode === 'sync_luring' && !booking.addedByDosenAt;
    if (takesLuringSeat) {
      const others = activity.bookings.filter((b) => b.id !== booking.id);
      const taken = countActiveSeats(
        others,
        dayKeyStr,
        activity.bimbinganMode,
        'sync_luring',
      );
      // No luring quota means the slot isn't open (see isSlotOpen).
      if (quotas.luring === null || taken >= quotas.luring) {
        throw new BadRequestException(seatQuotaFullMessage('sync_luring'));
      }
    }

    // Guarded on the mode we read (and on the booking still being active on
    // a hybrid session), so a concurrent switch, cancel or mode change of the
    // activity is not silently overwritten.
    const { count } = await this.prisma.scheduleBooking.updateMany({
      where: {
        id: booking.id,
        seatMode: booking.seatMode,
        noShowAt: null,
        cancelledAt: null,
        scheduleActivity: { bimbinganMode: 'hybrid' },
      },
      data: { seatMode, seatModeChangedAt: now },
    });
    if (count === 0) {
      throw new BadRequestException(
        'Mode bimbingan baru saja berubah. Muat ulang halaman.',
      );
    }

    if (takesLuringSeat) {
      // Another student may have taken the last luring seat between the
      // check above and the write; give it back if so.
      await this.assertWithinSeatQuota(
        {
          activityId: activity.id,
          activityMode: activity.bimbinganMode,
          date: booking.date,
          seatMode: 'sync_luring',
          quota: quotas.luring,
        },
        () =>
          this.prisma.scheduleBooking.updateMany({
            where: { id: booking.id, seatMode: 'sync_luring' },
            data: {
              seatMode: booking.seatMode,
              seatModeChangedAt: booking.seatModeChangedAt,
            },
          }),
      );
    }

    const after = activity.bookings.map((b) =>
      b.id === booking.id ? { ...b, seatMode } : b,
    );
    const booked = {
      luring: countActiveSeats(
        after,
        dayKeyStr,
        activity.bimbinganMode,
        'sync_luring',
      ),
      async: countActiveSeats(
        after,
        dayKeyStr,
        activity.bimbinganMode,
        'async',
      ),
    };
    const remaining = (quota: number | null, used: number) =>
      quota === null ? null : Math.max(0, quota - used);

    const fromMode = current ?? 'sync_luring';
    const slot = {
      date: dayKeyStr,
      startTime,
      endTime: exception?.endTime ?? activity.endTime,
    };
    const studentName = student.name || student.nim;
    if (student.email && student.notifyEmailEnabled) {
      void this.mailer
        .notifyStudentSeatModeChanged({
          to: student.email,
          locale: student.locale,
          studentName,
          ...slot,
          fromMode,
          toMode: seatMode,
          location: exception?.location ?? activity.location,
        })
        .catch(() => {});
    }
    void this.mailer
      .notifyAdminSeatModeChanged({
        studentName,
        nim: student.nim,
        ...slot,
        fromMode,
        toMode: seatMode,
        remaining: {
          luring: remaining(quotas.luring, booked.luring),
          async: remaining(quotas.async, booked.async),
        },
      })
      .catch(() => {});

    return {
      bookingId: booking.id,
      seatMode,
      quota: quotas,
      booked,
    };
  }

  async create(dto: CreateScheduleActivityDto) {
    this.validateTimes(dto.startTime, dto.endTime);
    const fillDeadlineHours = dto.fillDeadlineHours ?? FILL_DEADLINE_HOURS;
    const sessionReminderList =
      dto.category !== 'Bimbingan'
        ? null
        : dto.sessionReminderHours !== undefined
          ? dto.sessionReminderHours === null
            ? []
            : normalizeSessionReminderHours(dto.sessionReminderHours)
          : dto.fillReminderHours !== undefined
            ? dto.fillReminderHours === null
              ? []
              : normalizeSessionReminderHours([dto.fillReminderHours])
            : fillDeadlineHours > 1
              ? [SESSION_READY_HOURS]
              : [];
    this.validateReminderAndDeadline(
      dto.category,
      fillDeadlineHours,
      sessionReminderList,
    );
    const fillReminderHours =
      sessionReminderList && sessionReminderList.length > 0
        ? sessionReminderList[0]
        : null;
    const activity = await this.prisma.scheduleActivity.create({
      data: {
        ...dto,
        // Only a hybrid session has an Async quota.
        asyncQuota: isHybrid(dto.bimbinganMode)
          ? (dto.asyncQuota ?? null)
          : null,
        fillDeadlineHours,
        fillReminderHours,
        sessionReminderHours:
          serializeSessionReminderHours(sessionReminderList),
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
    // A manual one-off session is not a schedule series: editing it here
    // (publishing it, giving it a quota or a recurrence) would turn it into
    // an open slot for other students.
    if (current.isManual) {
      throw new BadRequestException(
        'Sesi bimbingan manual tidak bisa diubah dari halaman Jadwal.',
      );
    }
    this.validateTimes(
      dto.startTime ?? current.startTime,
      dto.endTime ?? current.endTime,
    );

    // The mode after this update: the DTO's when sent, else the stored one.
    // Only a hybrid session may keep an Async quota; any other mode clears it.
    // While it stays hybrid and the DTO omits asyncQuota, leave it untouched.
    const resultingMode =
      dto.bimbinganMode !== undefined
        ? dto.bimbinganMode
        : current.bimbinganMode;
    const asyncQuota = isHybrid(resultingMode) ? dto.asyncQuota : null;
    const resultingCategory = dto.category ?? current.category;
    const resultingDeadline =
      dto.fillDeadlineHours ?? current.fillDeadlineHours ?? FILL_DEADLINE_HOURS;
    const requestedSessionReminders =
      dto.sessionReminderHours !== undefined
        ? dto.sessionReminderHours === null
          ? []
          : normalizeSessionReminderHours(dto.sessionReminderHours)
        : dto.fillReminderHours !== undefined
          ? dto.fillReminderHours === null
            ? []
            : normalizeSessionReminderHours([dto.fillReminderHours])
          : undefined;
    const resultingReminderList =
      resultingCategory !== 'Bimbingan'
        ? null
        : requestedSessionReminders !== undefined
          ? requestedSessionReminders
          : current.sessionReminderHours != null
            ? (parseSessionReminderHours(current.sessionReminderHours) ?? [])
            : current.category !== 'Bimbingan'
              ? resultingDeadline > 1
                ? [SESSION_READY_HOURS]
                : []
              : null;
    this.validateReminderAndDeadline(
      resultingCategory,
      resultingDeadline,
      resultingReminderList,
    );

    const serializedSessionReminders =
      resultingCategory !== 'Bimbingan'
        ? null
        : requestedSessionReminders !== undefined
          ? serializeSessionReminderHours(requestedSessionReminders)
          : current.category !== 'Bimbingan'
            ? serializeSessionReminderHours(resultingReminderList)
            : undefined;
    const fillReminderHours =
      resultingCategory !== 'Bimbingan'
        ? null
        : requestedSessionReminders !== undefined
          ? (requestedSessionReminders[0] ?? null)
          : current.category !== 'Bimbingan'
            ? (resultingReminderList?.[0] ?? null)
            : undefined;

    const activity = await this.prisma.scheduleActivity.update({
      where: { id },
      data: {
        ...dto,
        asyncQuota,
        fillDeadlineHours:
          dto.fillDeadlineHours !== undefined
            ? dto.fillDeadlineHours
            : undefined,
        fillReminderHours,
        sessionReminderHours: serializedSessionReminders,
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

  private validateReminderAndDeadline(
    category: string,
    fillDeadlineHours: number,
    sessionReminderHours: number[] | null | undefined,
  ) {
    if (
      category !== 'Bimbingan' ||
      !sessionReminderHours ||
      sessionReminderHours.length === 0
    ) {
      return;
    }
    const invalid = sessionReminderHours.some(
      (hours) =>
        !Number.isInteger(hours) || hours < 1 || hours >= fillDeadlineHours,
    );
    if (invalid) {
      throw new BadRequestException(
        'Waktu reminder harus lebih kecil dari batas pengumpulan laporan (dalam jam sebelum bimbingan).',
      );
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
      // A hybrid session is ready only once both its quotas are set.
      const ready = occurrences.filter(
        (item) => item.category === 'Bimbingan' && isOccurrenceOpen(item),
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
          asyncQuota: item.asyncQuota,
          fillDeadlineHours: item.fillDeadlineHours,
        })),
      });
    } catch (error) {
      this.logger.error(
        'Failed to announce upcoming Bimbingan availability',
        error as Error,
      );
    }
  }
}

/** Expands one activity's weekly recurrence into the occurrences that fall in
 * [from, to), with cancelled exceptions dropped and override fields applied.
 * Shared by the public schedule and the admin .ics export. */
export function expandOccurrences(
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
  const events: ScheduleOccurrence[] = [];

  for (let week = 0; week < activity.recurrenceWeeks; week += 1) {
    const occurrence = new Date(firstOccurrence.getTime() + week * 7 * DAY_MS);
    if (occurrence < from || occurrence >= to) continue;

    const occurrenceDate = dateKey(occurrence);
    const exception = exceptionsByDate.get(occurrenceDate);
    if (exception?.cancelled) continue;

    const baseQuotas = effectiveQuotas(activity, exception);
    const hybrid = isHybrid(activity.bimbinganMode);
    const bookings = activity.bookings ?? [];
    const extraLuring = hybrid
      ? countLiveExtraSeats(
          bookings,
          occurrenceDate,
          activity.bimbinganMode,
          'sync_luring',
        )
      : countLiveExtraSeats(bookings, occurrenceDate, activity.bimbinganMode);
    const extraAsync = hybrid
      ? countLiveExtraSeats(
          bookings,
          occurrenceDate,
          activity.bimbinganMode,
          'async',
        )
      : 0;
    const quotas = effectiveQuotasWithExtra(
      baseQuotas,
      { luring: extraLuring, async: extraAsync },
      activity.bimbinganMode,
    );
    const regularTotal = countActiveSeats(
      bookings,
      occurrenceDate,
      activity.bimbinganMode,
    );
    const regularLuring = hybrid
      ? countActiveSeats(
          bookings,
          occurrenceDate,
          activity.bimbinganMode,
          'sync_luring',
        )
      : 0;
    const regularAsync = hybrid
      ? countActiveSeats(
          bookings,
          occurrenceDate,
          activity.bimbinganMode,
          'async',
        )
      : 0;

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
      quota: quotas.luring,
      asyncQuota: quotas.async,
      bookedCount: regularTotal + extraLuring + extraAsync,
      bookedCountLuring: hybrid ? regularLuring + extraLuring : 0,
      bookedCountAsync: hybrid ? regularAsync + extraAsync : 0,
      bimbinganMode: activity.bimbinganMode,
      fillDeadlineHours:
        exception?.fillDeadlineHours ??
        activity.fillDeadlineHours ??
        FILL_DEADLINE_HOURS,
      fillReminderHours:
        exception?.fillReminderHours !== undefined
          ? exception.fillReminderHours
          : (activity.fillReminderHours ?? null),
      sessionReminderHours:
        exception?.sessionReminderHours != null
          ? (parseSessionReminderHours(exception.sessionReminderHours) ?? [])
          : activity.sessionReminderHours != null
            ? (parseSessionReminderHours(activity.sessionReminderHours) ?? [])
            : [SESSION_READY_HOURS],
    });
  }

  return events;
}
