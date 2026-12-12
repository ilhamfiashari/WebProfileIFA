import { PrismaClient } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { PrismaService } from '../prisma/prisma.service';
import type { ThesisNotificationMailer } from '../thesis-students/thesis-notification-mailer';
import { ThesisStudentsService } from '../thesis-students/thesis-students.service';
import { AddExtraBookingDto } from './dto/add-extra-booking.dto';
import { AdminSessionsRangeDto } from './dto/admin-sessions-range.dto';
import { ScheduleActivitiesService } from './schedule-activities.service';

const DAY_MS = 24 * 60 * 60 * 1000;

// The dosen adds a student to a session that already took place: the booking
// must not be voided on the spot, the student gets 24 hours from the add to
// fill that date's riwayat, and the date closes after it. Real SQLite + real
// migrations; only Date is faked.
describe('adding a student to a session that has already ended', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let students: ThesisStudentsService;
  let schedule: ScheduleActivitiesService;
  const mailer = {
    notifyStudentExtraBooking: jest.fn().mockResolvedValue(undefined),
    notifyAdminNewProgress: jest.fn().mockResolvedValue(undefined),
    notifyStudentBookingCancelled: jest.fn().mockResolvedValue(undefined),
  };

  // Monday 2 Nov 2026 09:00-10:00 WIB; "now" is Thursday 5 Nov 12:00 WIB.
  const PAST = '2026-11-02';
  const NOW = new Date('2026-11-05T05:00:00.000Z');
  let activityId: string;
  let hybridId: string;
  let budi: { id: string; email: string; nim: string };

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), 'extra-past-spec-'));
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
    const base = {
      category: 'Bimbingan',
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '10:00',
      startDate: new Date('2026-10-05T00:00:00.000Z'),
    };
    activityId = (
      await prisma.scheduleActivity.create({
        data: { ...base, title: 'Bimbingan', quota: 1 },
      })
    ).id;
    hybridId = (
      await prisma.scheduleActivity.create({
        data: {
          ...base,
          title: 'Bimbingan Hybrid',
          bimbinganMode: 'hybrid',
          quota: 1,
          asyncQuota: 1,
        },
      })
    ).id;
    budi = (await prisma.thesisStudent.create({
      data: {
        nim: '121450001',
        name: 'Budi',
        email: 'budi@student.itera.ac.id',
      },
    })) as { id: string; email: string; nim: string };
  });

  const fill = (date = PAST) =>
    students.addProgress(budi.id, {
      email: budi.email,
      date,
      notes: 'Membahas Bab I',
      driveLink: 'https://drive.google.com/x',
    });

  it('creates an extra seat with a 24h fill window that the sweep respects', async () => {
    const result = await schedule.addExtraBooking(activityId, PAST, budi.nim);
    expect(result.sessionEnded).toBe(true);
    const booking = await prisma.scheduleBooking.findUniqueOrThrow({
      where: { id: result.bookingId },
    });
    expect(booking.addedByDosenAt?.getTime()).toBe(NOW.getTime());
    expect(booking.lateFillUntil?.getTime()).toBe(NOW.getTime() + DAY_MS);
    expect(booking.extraFillUntil?.getTime()).toBe(NOW.getTime() + DAY_MS);
    // The session start is long gone, yet the booking is not voided.
    expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
    expect(mailer.notifyStudentExtraBooking).toHaveBeenCalledWith(
      expect.objectContaining({ date: PAST, past: true }),
    );
  });

  it('lets the student fill that date inside the window; the entry carries the deadline', async () => {
    await schedule.addExtraBooking(activityId, PAST, budi.nim);
    jest.setSystemTime(new Date(NOW.getTime() + DAY_MS - 1));
    const entry = await fill();
    expect(entry.lateFillUntil?.getTime()).toBe(NOW.getTime() + DAY_MS);
    // Already filled: the sweep leaves it alone even after the window.
    jest.setSystemTime(new Date(NOW.getTime() + DAY_MS + 1));
    expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
    // And the entry is locked like any late entry.
    await expect(
      students.updateProgress(entry.id, {
        email: budi.email,
        notes: 'x',
      } as never),
    ).rejects.toThrow('sudah lewat');
  });

  it('blocks filling after the window, even before the sweep runs', async () => {
    await schedule.addExtraBooking(activityId, PAST, budi.nim);
    jest.setSystemTime(new Date(NOW.getTime() + DAY_MS + 1));
    await expect(fill()).rejects.toThrow('sudah lewat');
    // Then the sweep voids it and the date stays closed.
    expect(await schedule.cancelOverdueNoShowBookings()).toBe(1);
    await expect(fill()).rejects.toThrow('sudah lewat');
    expect(await prisma.thesisProgress.count()).toBe(0);
  });

  it('keeps the existing rules: duplicates, cancelled dates, finished students', async () => {
    await schedule.addExtraBooking(activityId, PAST, budi.nim);
    await expect(
      schedule.addExtraBooking(activityId, PAST, budi.nim),
    ).rejects.toThrow('sudah terdaftar');

    await prisma.scheduleException.create({
      data: {
        scheduleActivityId: activityId,
        date: new Date('2026-10-26T00:00:00.000Z'),
        cancelled: true,
      },
    });
    await expect(
      schedule.addExtraBooking(activityId, '2026-10-26', budi.nim),
    ).rejects.toThrow('dibatalkan');

    await prisma.thesisStudent.update({
      where: { id: budi.id },
      data: { status: 'Selesai' },
    });
    await expect(
      schedule.addExtraBooking(activityId, '2026-10-19', budi.nim),
    ).rejects.toThrow('sudah selesai');
  });

  it('two racing adds of the same student give one seat and a 400, not a 500 (regression)', async () => {
    const results = await Promise.allSettled([
      schedule.addExtraBooking(activityId, PAST, budi.nim),
      schedule.addExtraBooking(activityId, PAST, budi.nim),
      schedule.addExtraBooking(activityId, PAST, budi.nim),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    for (const failed of results.filter((r) => r.status === 'rejected')) {
      expect((failed as PromiseRejectedResult).reason).toMatchObject({
        status: 400,
        message: 'Mahasiswa ini sudah terdaftar pada tanggal ini',
      });
    }
    expect(await prisma.scheduleBooking.count()).toBe(1);
  });

  it('records the seat mode on a hybrid session, outside both quotas', async () => {
    const result = await schedule.addExtraBooking(
      hybridId,
      PAST,
      budi.nim,
      'async',
    );
    const booking = await prisma.scheduleBooking.findUniqueOrThrow({
      where: { id: result.bookingId },
    });
    expect(booking.seatMode).toBe('async');
    const [session] = (
      await schedule.listAdminSessions(PAST, '2026-11-03')
    ).filter((item) => item.activityId === hybridId);
    expect(session).toMatchObject({
      bimbinganMode: 'hybrid',
      ended: true,
      asyncQuota: 2, // 1 base + 1 live extra async seat
      bookedCountAsync: 1,
      extraCount: 1,
      bookedStudentIds: [budi.id],
    });
  });

  it('a session still to come (old "full quota" flow) is never voided before it happens', async () => {
    const result = await schedule.addExtraBooking(
      activityId,
      '2026-11-09',
      budi.nim,
    );
    expect(result.sessionEnded).toBe(false);
    const booking = await prisma.scheduleBooking.findUniqueOrThrow({
      where: { id: result.bookingId },
    });
    expect(booking.lateFillGrantedAt).toBeNull();
    // Monday 9 Nov 09:00-10:00 WIB ends 03:00Z: the deadline is 24h after
    // that, never 24h after the add (which would void it before it happens).
    expect(booking.extraFillUntil).toBeNull();
    expect(result.fillUntil).toBe('2026-11-10T03:00:00.000Z');
    jest.setSystemTime(new Date(NOW.getTime() + 25 * 60 * 60 * 1000));
    expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
    jest.setSystemTime(new Date('2026-11-09T01:30:00.000Z')); // < 1h before start
    expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
    expect((await fill('2026-11-09')).lateFillUntil).toBeNull();
  });

  it('rejects impossible calendar dates at the DTO (they used to reach the service as a 500)', async () => {
    const extra = plainToInstance(AddExtraBookingDto, {
      date: '2026-13-45',
      nim: '1',
    });
    expect((await validate(extra)).map((e) => e.property)).toEqual(['date']);
    const range = plainToInstance(AdminSessionsRangeDto, {
      from: '2026-02-31',
      to: '2026-03-01',
    });
    expect((await validate(range)).map((e) => e.property)).toEqual(['from']);
    await expect(
      schedule.addExtraBooking(activityId, '2026-13-45', budi.nim),
    ).rejects.toThrow('Tanggal tidak valid.');
    await expect(
      schedule.listBookings(activityId, '2026-99-99'),
    ).rejects.toThrow('Tanggal tidak valid.');
  });
});
