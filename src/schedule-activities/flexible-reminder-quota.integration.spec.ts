import { BadRequestException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { PrismaService } from '../prisma/prisma.service';
import type { ThesisNotificationMailer } from '../thesis-students/thesis-notification-mailer';
import { ThesisStudentsService } from '../thesis-students/thesis-students.service';
import { ScheduleActivitiesService } from './schedule-activities.service';

describe('flexible reminder/deadline hours, auto-expanded quota & history range filter', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let students: ThesisStudentsService;
  let schedule: ScheduleActivitiesService;
  const mailer = {
    notifyStudentsScheduleAvailable: jest.fn().mockResolvedValue(undefined),
    notifyStudentFillReminder: jest.fn().mockResolvedValue(undefined),
    notifyStudentSessionReminder: jest.fn().mockResolvedValue(undefined),
    notifyStudentBookingCancelled: jest.fn().mockResolvedValue(undefined),
    notifyStudentBimbinganBlocked: jest.fn().mockResolvedValue(undefined),
    notifyStudentExtraBooking: jest.fn().mockResolvedValue(undefined),
  };

  // Monday 16 Nov 2026 09:00-10:00 WIB -> 02:00Z..03:00Z.
  // "Now" starts at Thursday 12 Nov 2026 09:00 WIB (02:00Z).
  const NOW = new Date('2026-11-12T02:00:00.000Z');
  const SESSION_DATE = '2026-11-16';

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), 'flex-reminder-quota-spec-'));
    const url = `file:${join(workDir, 'test.db')}`;
    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'ignore',
    });
    prisma = new PrismaClient({ datasources: { db: { url } } });
  }, 60_000);

  afterAll(async () => {
    jest.useRealTimers();
    await prisma.$disconnect();
    rmSync(workDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    jest.useFakeTimers({
      now: NOW,
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'requestIdleCallback',
        'cancelIdleCallback',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
    jest.clearAllMocks();
    for (const table of [
      'scheduleAvailabilityNotification',
      'thesisDocument',
      'thesisProgress',
      'scheduleBooking',
      'scheduleException',
      'scheduleActivity',
      'thesisStudent',
    ] as const) {
      await (
        prisma[table] as unknown as { deleteMany: () => Promise<unknown> }
      ).deleteMany();
    }
    students = new ThesisStudentsService(
      prisma as unknown as PrismaService,
      mailer as unknown as ThesisNotificationMailer,
    );
    schedule = new ScheduleActivitiesService(
      prisma as unknown as PrismaService,
      mailer as unknown as ThesisNotificationMailer,
      students,
    );
  });

  const makeStudent = (idx: number) =>
    prisma.thesisStudent.create({
      data: {
        nim: `12145000${idx}`,
        name: `Mahasiswa ${idx}`,
        email: `mhs${idx}@student.itera.ac.id`,
      },
    });

  it('validates sessionReminderHours < fillDeadlineHours for Bimbingan', async () => {
    await expect(
      schedule.create({
        title: 'Bimbingan',
        category: 'Bimbingan',
        dayOfWeek: 1,
        startTime: '09:00',
        endTime: '10:00',
        startDate: '2026-11-16',
        recurrenceWeeks: 1,
        quota: 4,
        bimbinganMode: 'sync_luring',
        fillDeadlineHours: 20,
        sessionReminderHours: [20],
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      schedule.create({
        title: 'Bimbingan',
        category: 'Bimbingan',
        dayOfWeek: 1,
        startTime: '09:00',
        endTime: '10:00',
        startDate: '2026-11-16',
        recurrenceWeeks: 1,
        quota: 4,
        bimbinganMode: 'sync_luring',
        fillDeadlineHours: 20,
        sessionReminderHours: [24, 1],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('announces H-X jam on create, cancels unfilled at H-X jam without pre-deadline nag, and sends multiple post-fill reminders', async () => {
    const s1 = await makeStudent(1);
    const s2 = await makeStudent(2);
    const activity = await schedule.create({
      title: 'Bimbingan TA',
      category: 'Bimbingan',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '10:00',
      location: 'Ruang IF',
      startDate: SESSION_DATE,
      recurrenceWeeks: 1,
      quota: 4,
      bimbinganMode: 'sync_luring',
      fillDeadlineHours: 20,
      sessionReminderHours: [12, 3, 1],
    });

    // Availability email fires asynchronously after create().
    for (let i = 0; i < 50; i++) {
      if (mailer.notifyStudentsScheduleAvailable.mock.calls.length > 0) break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(mailer.notifyStudentsScheduleAvailable).toHaveBeenCalledWith(
      expect.objectContaining({
        activities: [
          expect.objectContaining({
            title: 'Bimbingan TA',
            quota: 4,
            fillDeadlineHours: 20,
          }),
        ],
      }),
    );

    // s1 & s2 self-book 4 days ahead: booking snapshots 20h deadline and [12, 3, 1] reminders.
    const booking1 = await schedule.selfBook(
      activity.id,
      SESSION_DATE,
      s1.email!,
    );
    const booking2 = await schedule.selfBook(
      activity.id,
      SESSION_DATE,
      s2.email!,
    );
    await prisma.scheduleBooking.updateMany({
      where: { id: { in: [booking1.id, booking2.id] } },
      data: { createdAt: NOW },
    });
    expect(booking1.fillDeadlineHours).toBe(20);
    expect(booking1.sessionReminderHours).toBe('[12,3,1]');

    // s1 fills riwayat before the 20h deadline; s2 does not.
    await prisma.thesisProgress.create({
      data: {
        thesisStudentId: s1.id,
        date: new Date('2026-11-16T00:00:00.000Z'),
        notes: 'Bab 3 selesai',
      },
    });

    // Pre-deadline unfilled reminders are disabled.
    const sessionStart = new Date('2026-11-16T02:00:00.000Z').getTime();
    jest.setSystemTime(new Date(sessionStart - 25 * 3600_000));
    expect(await schedule.sendFillRiwayatReminders()).toBe(0);
    expect(mailer.notifyStudentFillReminder).not.toHaveBeenCalled();

    // At H-20h: s2 (unfilled) is auto-cancelled, s1 (filled) stays booked; self-booking closes.
    const s3 = await makeStudent(3);
    jest.setSystemTime(new Date(sessionStart - 20 * 3600_000));
    await expect(
      schedule.selfBook(activity.id, SESSION_DATE, s3.email!),
    ).rejects.toThrow('20 jam sebelum jadwal dimulai');

    expect(await schedule.cancelOverdueNoShowBookings()).toBe(1);
    expect(mailer.notifyStudentBookingCancelled).toHaveBeenCalledWith(
      expect.objectContaining({
        to: s2.email,
        fillDeadlineHours: 20,
      }),
    );

    // Post-fill reminders fire for s1 at H-12h, H-3h, and H-1h — never before H-12h and never twice.
    jest.setSystemTime(new Date(sessionStart - 13 * 3600_000));
    expect(await schedule.sendSessionReadyReminders()).toBe(0);

    jest.setSystemTime(new Date(sessionStart - 12 * 3600_000));
    expect(await schedule.sendSessionReadyReminders()).toBe(1);
    expect(mailer.notifyStudentSessionReminder).toHaveBeenLastCalledWith(
      expect.objectContaining({ to: s1.email, hoursBefore: 12 }),
    );
    expect(await schedule.sendSessionReadyReminders()).toBe(0);

    jest.setSystemTime(new Date(sessionStart - 3 * 3600_000));
    expect(await schedule.sendSessionReadyReminders()).toBe(1);
    expect(mailer.notifyStudentSessionReminder).toHaveBeenLastCalledWith(
      expect.objectContaining({ to: s1.email, hoursBefore: 3 }),
    );

    jest.setSystemTime(new Date(sessionStart - 1 * 3600_000));
    expect(await schedule.sendSessionReadyReminders()).toBe(1);
    expect(mailer.notifyStudentSessionReminder).toHaveBeenLastCalledWith(
      expect.objectContaining({ to: s1.email, hoursBefore: 1 }),
    );
    expect(await schedule.sendSessionReadyReminders()).toBe(0);
    expect(mailer.notifyStudentSessionReminder).toHaveBeenCalledTimes(3);
  });

  it('expands displayed quota automatically when manual students are added (4 -> 6) without opening extra regular slots', async () => {
    const s = await Promise.all([1, 2, 3, 4, 5, 6, 7].map(makeStudent));
    const activity = await schedule.create({
      title: 'Bimbingan Kuota 4',
      category: 'Bimbingan',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '10:00',
      startDate: SESSION_DATE,
      recurrenceWeeks: 1,
      quota: 4,
      bimbinganMode: 'sync_luring',
    });

    // 4 regular students fill the base quota of 4.
    for (const student of s.slice(0, 4)) {
      await schedule.selfBook(activity.id, SESSION_DATE, student.email!);
    }

    // Dosen manually adds 2 more students.
    await schedule.addExtraBooking(activity.id, SESSION_DATE, s[4].nim);
    await schedule.addExtraBooking(activity.id, SESSION_DATE, s[5].nim);

    // Quota across occurrences, admin session picker, student schedule, and dashboard bookings is now 6!
    const [occ] = await schedule.findPublishedOccurrences(
      SESSION_DATE,
      '2026-11-17',
    );
    expect(occ).toMatchObject({ quota: 6, bookedCount: 6 });

    const [adminSession] = await schedule.listAdminSessions(
      SESSION_DATE,
      '2026-11-17',
    );
    expect(adminSession).toMatchObject({
      quota: 6,
      bookedCount: 6,
      extraCount: 2,
    });

    const [mine] = await schedule.listMyBookings(s[0].email!);
    expect(mine.quota).toBe(6);

    const allRows = await students.getAllBookings();
    expect(allRows).toHaveLength(6);
    expect(allRows.every((row) => row.quota === 6)).toBe(true);

    // A 7th student trying to self-book is STILL rejected because the 4 regular seats are full.
    await expect(
      schedule.selfBook(activity.id, SESSION_DATE, s[6].email!),
    ).rejects.toThrow('Kuota sudah penuh');
  });

  it('filters dashboard/bookings by optional from/to date window', async () => {
    const s1 = await makeStudent(1);
    const activity = await schedule.create({
      title: 'Bimbingan Mingguan',
      category: 'Bimbingan',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '10:00',
      startDate: '2026-10-26',
      recurrenceWeeks: 4,
      quota: 4,
      bimbinganMode: 'sync_luring',
    });

    await schedule.addExtraBooking(activity.id, '2026-10-26', s1.nim);
    await schedule.addExtraBooking(activity.id, '2026-11-02', s1.nim);
    await schedule.addExtraBooking(activity.id, '2026-11-09', s1.nim);

    expect(await students.getAllBookings()).toHaveLength(3);
    const lastTwoWeeks = await students.getAllBookings(
      '2026-11-02',
      '2026-11-16',
    );
    expect(lastTwoWeeks.map((row) => row.date)).toEqual([
      '2026-11-02',
      '2026-11-09',
    ]);
    const lastOneWeek = await students.getAllBookings(
      '2026-11-09',
      '2026-11-16',
    );
    expect(lastOneWeek.map((row) => row.date)).toEqual(['2026-11-09']);
  });

  it('automatically frees quota immediately when an overdue booking missed the fill deadline (even before cron)', async () => {
    const s1 = await makeStudent(1);
    const s2 = await makeStudent(2);
    const activity = await schedule.create({
      title: 'Bimbingan Async',
      category: 'Bimbingan',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '10:00',
      startDate: SESSION_DATE,
      recurrenceWeeks: 1,
      quota: 1,
      bimbinganMode: 'async',
      fillDeadlineHours: 24,
    });

    const booking1 = await schedule.selfBook(
      activity.id,
      SESSION_DATE,
      s1.email!,
    );
    await prisma.scheduleBooking.update({
      where: { id: booking1.id },
      data: { createdAt: NOW },
    });

    const [beforeDeadline] = await schedule.findPublishedOccurrences(
      SESSION_DATE,
      '2026-11-17',
    );
    expect(beforeDeadline).toMatchObject({ quota: 1, bookedCount: 1 });

    // Move past the 24h fill deadline (async booking itself stays open until session end).
    const sessionStart = new Date('2026-11-16T02:00:00.000Z').getTime();
    jest.setSystemTime(new Date(sessionStart - 23 * 3600_000));

    // Even without calling cron manually, selfBook detects the overdue seat,
    // auto-cancels s1, frees the quota, and lets s2 take the seat.
    await schedule.selfBook(activity.id, SESSION_DATE, s2.email!);

    const s1Row = await prisma.scheduleBooking.findUniqueOrThrow({
      where: { id: booking1.id },
    });
    expect(s1Row.noShowAt).not.toBeNull();
    expect(s1Row.autoCancelledAt).not.toBeNull();

    const [afterSwap] = await schedule.findPublishedOccurrences(
      SESSION_DATE,
      '2026-11-17',
    );
    expect(afterSwap).toMatchObject({ quota: 1, bookedCount: 1 });
  });
});
