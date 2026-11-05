import { PrismaClient } from '@prisma/client';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { PrismaService } from '../prisma/prisma.service';
import type { ThesisNotificationMailer } from '../thesis-students/thesis-notification-mailer';
import { ThesisStudentsService } from '../thesis-students/thesis-students.service';
import { CreateManualSessionDto } from './dto/create-manual-session.dto';
import { ScheduleActivitiesService } from './schedule-activities.service';
import { ScheduleCalendarService } from './schedule-calendar.service';

const DAY_MS = 24 * 60 * 60 * 1000;

// "Catat bimbingan manual": the dosen records a bimbingan on any date, with
// or without a session there. Real SQLite + real migrations; only Date is
// faked.
describe('manual bimbingan sessions', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let students: ThesisStudentsService;
  let schedule: ScheduleActivitiesService;
  const mailer = {
    notifyStudentExtraBooking: jest.fn().mockResolvedValue(undefined),
    notifyAdminNewProgress: jest.fn().mockResolvedValue(undefined),
    notifyStudentBookingCancelled: jest.fn().mockResolvedValue(undefined),
    notifyStudentsScheduleAvailable: jest.fn().mockResolvedValue(undefined),
  };

  // "Now" is Thursday 5 Nov 2026 12:00 WIB. No session exists on any date.
  const NOW = new Date('2026-11-05T05:00:00.000Z');
  const PAST = '2026-11-02';
  const FUTURE = '2026-11-12';
  let budi: { id: string; email: string; nim: string };
  let siti: { id: string; email: string; nim: string };

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), 'manual-session-spec-'));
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
    budi = (await prisma.thesisStudent.create({
      data: {
        nim: '121450001',
        name: 'Budi',
        email: 'budi@student.itera.ac.id',
      },
    })) as typeof budi;
    siti = (await prisma.thesisStudent.create({
      data: {
        nim: '121450002',
        name: 'Siti',
        email: 'siti@student.itera.ac.id',
      },
    })) as typeof siti;
  });

  const manual = (overrides: Partial<CreateManualSessionDto> = {}) =>
    schedule.createManualSession({
      date: PAST,
      startTime: '09:00',
      endTime: '10:00',
      bimbinganMode: 'sync_luring',
      nims: [budi.nim],
      ...overrides,
    } as CreateManualSessionDto);

  const fill = (student: { id: string; email: string }, date = PAST) =>
    students.addProgress(student.id, {
      email: student.email,
      date,
      notes: 'Membahas Bab I',
      driveLink: 'https://drive.google.com/x',
    });

  describe('on a past date with no session at all', () => {
    it('creates a hidden one-off session and an extra seat with a 24h fill window', async () => {
      const result = await manual({ location: ' Ruang 3 ', note: ' lupa ' });
      expect(result.sessionEnded).toBe(true);
      const activity = await prisma.scheduleActivity.findUniqueOrThrow({
        where: { id: result.activityId },
        include: { bookings: true },
      });
      expect(activity).toMatchObject({
        isManual: true,
        published: false,
        recurrenceWeeks: 1,
        quota: 0,
        asyncQuota: null,
        category: 'Bimbingan',
        dayOfWeek: 1,
        location: 'Ruang 3',
        manualNote: 'lupa',
      });
      expect(activity.startDate.toISOString().slice(0, 10)).toBe(PAST);
      const [booking] = activity.bookings;
      expect(booking.addedByDosenAt?.getTime()).toBe(NOW.getTime());
      expect(booking.lateFillUntil?.getTime()).toBe(NOW.getTime() + DAY_MS);
      expect(booking.extraFillUntil?.getTime()).toBe(NOW.getTime() + DAY_MS);
      expect(booking.noShowAt).toBeNull();
      expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
      expect(mailer.notifyStudentExtraBooking).toHaveBeenCalledWith(
        expect.objectContaining({
          to: budi.email,
          date: PAST,
          startTime: '09:00',
          past: true,
          location: 'Ruang 3',
        }),
      );
    });

    it('lets the student fill that date within 24 hours, then closes it', async () => {
      await manual({ nims: [budi.nim, siti.nim] });
      const entry = await fill(budi);
      expect(entry.lateFillUntil?.getTime()).toBe(NOW.getTime() + DAY_MS);
      jest.setSystemTime(new Date(NOW.getTime() + DAY_MS + 1));
      await expect(fill(siti)).rejects.toThrow('sudah lewat');
      expect(await schedule.cancelOverdueNoShowBookings()).toBe(1);
    });
  });

  it('on a future date is an ordinary extra seat (no fill-window grant)', async () => {
    const result = await manual({
      date: FUTURE,
      startTime: '13:00',
      endTime: '14:00',
    });
    expect(result.sessionEnded).toBe(false);
    const booking = await prisma.scheduleBooking.findFirstOrThrow({
      where: { scheduleActivityId: result.activityId },
    });
    expect(booking.lateFillGrantedAt).toBeNull();
    expect(booking.extraFillUntil?.getTime()).toBe(NOW.getTime() + DAY_MS);
    expect((await fill(budi, FUTURE)).lateFillUntil).toBeNull();
    expect(mailer.notifyStudentExtraBooking).toHaveBeenCalledWith(
      expect.objectContaining({ past: false }),
    );
  });

  it('adds several students at once, each emailed', async () => {
    const result = await manual({ nims: [budi.nim, siti.nim, budi.nim] });
    expect(result.students.map((s) => s.studentName).sort()).toEqual([
      'Budi',
      'Siti',
    ]);
    expect(await prisma.scheduleBooking.count()).toBe(2);
    expect(mailer.notifyStudentExtraBooking).toHaveBeenCalledTimes(2);
  });

  describe('never offered to other students', () => {
    it('is absent from the public/student occurrences and the admin schedule list', async () => {
      await manual({ date: FUTURE });
      expect(
        await schedule.findPublishedOccurrences(FUTURE, '2026-11-13'),
      ).toEqual([]);
      expect(await schedule.findAll()).toEqual([]);
    });

    it('cannot be self-booked, booked by the regular admin add, or edited into a series', async () => {
      const { activityId } = await manual({ date: '2026-11-06' });
      await expect(
        schedule.selfBook(activityId, '2026-11-06', siti.email),
      ).rejects.toThrow('tidak bisa dipesan');
      await expect(
        schedule.addBooking(activityId, {
          date: '2026-11-06',
          thesisStudentId: siti.id,
        }),
      ).rejects.toThrow('tidak bisa dipesan');
      await expect(
        schedule.update(activityId, { published: true, quota: 5 } as never),
      ).rejects.toThrow('tidak bisa diubah');
    });

    it('is listed, labelled, in the admin picker and the dosen calendar export', async () => {
      const { activityId } = await manual({ note: 'Konsultasi' });
      const [session] = await schedule.listAdminSessions(PAST, '2026-11-03');
      expect(session).toMatchObject({
        activityId,
        manual: true,
        note: 'Konsultasi',
        ended: true,
        bookedStudentIds: [budi.id],
      });
      const ics = await new ScheduleCalendarService(
        prisma as unknown as PrismaService,
      ).exportAdminCalendar();
      expect(ics).toContain('Bimbingan manual (Manual)');
    });

    it("shows up, labelled, in the student's own bookings and the admin views", async () => {
      await manual();
      const mine = await schedule.listMyBookings(budi.email);
      expect(mine).toEqual([
        expect.objectContaining({ date: PAST, isManual: true }),
      ]);
      const admin = await students.listBookingsForAdmin(budi.id);
      expect(admin[0]).toMatchObject({ manual: true, state: 'late_open' });
      const week = await students.getAllBookings();
      expect(week[0]).toMatchObject({ manual: true, extra: true });
    });
  });

  describe('refusals are 4xx, never a 500', () => {
    it('a student already on a session that date (also another manual one)', async () => {
      await manual();
      await expect(
        manual({ startTime: '13:00', endTime: '14:00' }),
      ).rejects.toThrow(
        new BadRequestException(
          'Budi sudah terdaftar pada sesi bimbingan tanggal ini.',
        ),
      );
      expect(await prisma.scheduleActivity.count()).toBe(1);
    });

    it('a double submit leaves at most one live session for the student', async () => {
      const results = await Promise.allSettled([manual(), manual(), manual()]);
      for (const failed of results.filter((r) => r.status === 'rejected')) {
        expect((failed as PromiseRejectedResult).reason).toBeInstanceOf(
          BadRequestException,
        );
      }
      const live = await prisma.scheduleBooking.count({
        where: { thesisStudentId: budi.id, noShowAt: null },
      });
      expect(live).toBeLessThanOrEqual(1);
      expect(await prisma.scheduleActivity.count()).toBe(live);
    });

    it('an unknown NIM or a finished student creates nothing', async () => {
      await expect(manual({ nims: [budi.nim, '999'] })).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await prisma.thesisStudent.update({
        where: { id: siti.id },
        data: { status: 'Selesai' },
      });
      await expect(manual({ nims: [budi.nim, siti.nim] })).rejects.toThrow(
        'sudah selesai',
      );
      expect(await prisma.scheduleActivity.count()).toBe(0);
      expect(await prisma.scheduleBooking.count()).toBe(0);
    });

    it('times out of order, an impossible date, a seat mode outside hybrid', async () => {
      await expect(
        manual({ startTime: '10:00', endTime: '10:00' }),
      ).rejects.toThrow('Jam selesai harus setelah jam mulai.');
      await expect(manual({ date: '2026-02-31' })).rejects.toThrow(
        'Tanggal tidak valid.',
      );
      await expect(manual({ seatMode: 'async' })).rejects.toThrow('Hybrid');
    });

    it('the DTO rejects bad times and an empty student list', async () => {
      const dto = plainToInstance(CreateManualSessionDto, {
        date: PAST,
        startTime: '25:00',
        endTime: '9:00',
        bimbinganMode: 'tatap_muka',
        nims: [],
      });
      expect((await validate(dto)).map((e) => e.property).sort()).toEqual([
        'bimbinganMode',
        'endTime',
        'nims',
        'startTime',
      ]);
    });
  });

  it('hybrid: every added student gets the chosen seat mode, outside the zero quotas', async () => {
    const result = await manual({
      bimbinganMode: 'hybrid',
      seatMode: 'async',
      nims: [budi.nim, siti.nim],
    });
    const activity = await prisma.scheduleActivity.findUniqueOrThrow({
      where: { id: result.activityId },
      include: { bookings: true },
    });
    expect(activity).toMatchObject({ quota: 0, asyncQuota: 0 });
    expect(activity.bookings.map((b) => b.seatMode)).toEqual([
      'async',
      'async',
    ]);
  });

  it('another student can be added to an existing manual session through the extra add', async () => {
    const { activityId } = await manual();
    const added = await schedule.addExtraBooking(activityId, PAST, siti.nim);
    expect(added.sessionEnded).toBe(true);
    // ...but not one who already has another session that day.
    const other = await manual({
      date: PAST,
      startTime: '15:00',
      endTime: '16:00',
      nims: [budi.nim],
    }).catch((error: unknown) => error);
    expect(other).toBeInstanceOf(BadRequestException);
  });
});
