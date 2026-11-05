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
    notifyStudentLateFillGranted: jest.fn().mockResolvedValue(undefined),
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

  describe('on a future date (session not yet taken place)', () => {
    // Thursday 12 Nov 13:00-14:00 WIB: ends 07:00Z; deadline 24h later.
    const END = new Date('2026-11-12T07:00:00.000Z');
    const DEADLINE = new Date(END.getTime() + DAY_MS);
    const addFuture = () =>
      manual({ date: FUTURE, startTime: '13:00', endTime: '14:00' });
    const at = (iso: Date | number) => jest.setSystemTime(new Date(iso));

    it('stores no deadline from the add; it is 24h after the session ends', async () => {
      const result = await addFuture();
      expect(result.sessionEnded).toBe(false);
      expect(result.fillUntil).toBe(DEADLINE.toISOString());
      const booking = await prisma.scheduleBooking.findFirstOrThrow({
        where: { scheduleActivityId: result.activityId },
      });
      expect(booking.lateFillGrantedAt).toBeNull();
      expect(booking.lateFillUntil).toBeNull();
      expect(booking.extraFillUntil).toBeNull();
      expect(mailer.notifyStudentExtraBooking).toHaveBeenCalledWith(
        expect.objectContaining({ past: false, until: DEADLINE }),
      );
      const [mine] = await schedule.listMyBookings(budi.email);
      expect(mine.fillUntil).toBe(DEADLINE.toISOString());
    });

    it('25h later it is not voided and the student can still fill it', async () => {
      const { activityId } = await addFuture();
      at(NOW.getTime() + 25 * 60 * 60 * 1000);
      expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
      const booking = await prisma.scheduleBooking.findFirstOrThrow({
        where: { scheduleActivityId: activityId },
      });
      expect(booking.noShowAt).toBeNull();
      // Even past the usual cut-off one hour before the session starts.
      at(new Date('2026-11-12T05:30:00.000Z'));
      expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
      // The student fills it after the session, as in the normal flow.
      at(END.getTime() + 2 * 60 * 60 * 1000);
      const entry = await fill(budi, FUTURE);
      expect(entry.lateFillUntil).toBeNull();
      at(DEADLINE.getTime() + 60_000);
      expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
    });

    it('once the session has ended, the normal no-show rule applies (24h after the end)', async () => {
      const { activityId } = await addFuture();
      at(DEADLINE.getTime() - 1);
      expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
      at(DEADLINE.getTime() + 1);
      expect(await schedule.cancelOverdueNoShowBookings()).toBe(1);
      const booking = await prisma.scheduleBooking.findFirstOrThrow({
        where: { scheduleActivityId: activityId },
      });
      expect(booking.noShowAt).not.toBeNull();
      await expect(fill(budi, FUTURE)).rejects.toThrow('otomatis dibatalkan');
      // ...and the dosen's ordinary one-time late-fill can still reopen it.
      await expect(students.grantLateFill(booking.id)).resolves.toBeTruthy();
      await expect(fill(budi, FUTURE)).resolves.toBeTruthy();
    });

    it('follows a later change of the session time', async () => {
      const { activityId } = await addFuture();
      await prisma.scheduleException.create({
        data: {
          scheduleActivityId: activityId,
          date: new Date(`${FUTURE}T00:00:00.000Z`),
          endTime: '18:00',
        },
      });
      at(DEADLINE.getTime() + 60_000); // past the old deadline
      expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
    });

    it('an older row that stored a 24h-from-add deadline is not voided before its session', async () => {
      const { activityId } = await addFuture();
      await prisma.scheduleBooking.updateMany({
        where: { scheduleActivityId: activityId },
        data: { extraFillUntil: new Date(NOW.getTime() + DAY_MS) },
      });
      at(NOW.getTime() + 25 * 60 * 60 * 1000);
      expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
    });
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
