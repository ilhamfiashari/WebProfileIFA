import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { PrismaService } from '../prisma/prisma.service';
import { ScheduleActivitiesService } from '../schedule-activities/schedule-activities.service';
import { ThesisNotificationMailer } from './thesis-notification-mailer';
import { ThesisStudentsService } from './thesis-students.service';

// Real SQLite + real migrations: the sweep, the streak of misses and the
// block are all query-level rules, and the migration itself (old bookings keep
// their 1-hour deadline) is part of what is being checked.
describe('bimbingan block after misses (24-hour riwayat rule)', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let students: ThesisStudentsService;
  let schedule: ScheduleActivitiesService;
  const mailer = {
    notifyStudentBookingCancelled: jest.fn().mockResolvedValue(undefined),
    notifyStudentBimbinganBlocked: jest.fn().mockResolvedValue(undefined),
    notifyStudentBimbinganUnblocked: jest.fn().mockResolvedValue(undefined),
    notifyStudentFillReminder: jest.fn().mockResolvedValue(undefined),
  };
  let activityId: string;
  let budi: { id: string; email: string };

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), 'bimbingan-block-spec-'));
    const url = `file:${join(workDir, 'test.db')}`;
    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'ignore',
    });
    prisma = new PrismaClient({ datasources: { db: { url } } });
  }, 60_000);

  afterAll(async () => {
    await prisma.$disconnect();
    rmSync(workDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    for (const table of [
      'thesisProgress',
      'scheduleBooking',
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
    activityId = (
      await prisma.scheduleActivity.create({
        data: {
          title: 'Bimbingan',
          category: 'Bimbingan',
          dayOfWeek: 1,
          startTime: '09:00',
          endTime: '10:00',
          startDate: new Date('2020-01-01'),
          quota: 5,
        },
      })
    ).id;
    budi = (await prisma.thesisStudent.create({
      data: {
        nim: '121450001',
        name: 'Budi',
        email: 'budi@student.itera.ac.id',
      },
    })) as { id: string; email: string };
  });

  const day = (offset: number) =>
    new Date(Date.now() + offset * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

  /**
   * A booking made well in advance for `date`. Once that date's 24-hour deadline
   * has passed, the sweep voids it. (`createdAt` is backdated: a booking only
   * just made gets 3 hours of grace, which these tests are not about.)
   */
  const overdue = (studentId: string, date: string, extra: object = {}) =>
    prisma.scheduleBooking.create({
      data: {
        scheduleActivityId: activityId,
        thesisStudentId: studentId,
        date: new Date(`${date}T00:00:00.000Z`),
        createdAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
        ...extra,
      },
    });

  const reload = () =>
    prisma.thesisStudent.findUniqueOrThrow({ where: { id: budi.id } });

  it('blocks a student for a few days after the first auto-cancelled booking', async () => {
    const missed = await overdue(budi.id, day(-3));

    expect(await schedule.cancelOverdueNoShowBookings()).toBe(1);

    const booking = await prisma.scheduleBooking.findUniqueOrThrow({
      where: { id: missed.id },
    });
    expect(booking.noShowAt).not.toBeNull();
    expect(booking.autoCancelledAt).not.toBeNull();
    const student = await reload();
    expect(student.bimbinganBlockPermanent).toBe(false);
    expect(student.bimbinganBlockedUntil!.getTime()).toBeGreaterThan(
      Date.now() + 6 * 24 * 60 * 60 * 1000,
    );
    expect(mailer.notifyStudentBimbinganBlocked).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'temporary' }),
    );
    expect(mailer.notifyStudentBookingCancelled).toHaveBeenCalledTimes(1);
  });

  it('blocks permanently after two misses in a row, in one sweep or across two', async () => {
    await overdue(budi.id, day(-6));
    await schedule.cancelOverdueNoShowBookings();
    expect((await reload()).bimbinganBlockPermanent).toBe(false);

    await overdue(budi.id, day(-2));
    await schedule.cancelOverdueNoShowBookings();

    const student = await reload();
    expect(student.bimbinganBlockPermanent).toBe(true);
    expect(student.bimbinganBlockedUntil).toBeNull();
    expect(mailer.notifyStudentBimbinganBlocked).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'permanent' }),
    );
  });

  it('goes straight to permanent when two bookings are voided together', async () => {
    await overdue(budi.id, day(-6));
    await overdue(budi.id, day(-2));

    await schedule.cancelOverdueNoShowBookings();

    expect((await reload()).bimbinganBlockPermanent).toBe(true);
    expect(mailer.notifyStudentBimbinganBlocked).toHaveBeenCalledTimes(1);
  });

  it('does not call two misses "in a row" when a session went ahead between them', async () => {
    await overdue(budi.id, day(-9));
    await schedule.cancelOverdueNoShowBookings();
    // A later session with a filled riwayat.
    await overdue(budi.id, day(-6));
    await prisma.thesisProgress.create({
      data: {
        thesisStudentId: budi.id,
        date: new Date(`${day(-6)}T00:00:00.000Z`),
        notes: 'sudah',
      },
    });
    await schedule.cancelOverdueNoShowBookings();
    await overdue(budi.id, day(-2));
    await schedule.cancelOverdueNoShowBookings();

    expect((await reload()).bimbinganBlockPermanent).toBe(false);
  });

  it('does not count a seat the dosen added by hand, a dosen cancellation or a forgiven miss', async () => {
    await overdue(budi.id, day(-9), {
      addedByDosenAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
    });
    await overdue(budi.id, day(-8), {
      noShowAt: new Date(),
      cancelledAt: new Date(),
    });
    await schedule.cancelOverdueNoShowBookings();
    expect(mailer.notifyStudentBimbinganBlocked).not.toHaveBeenCalled();
    expect((await reload()).bimbinganBlockedAt).toBeNull();
  });

  it('leaves a booking alone while its 24-hour deadline has not passed', async () => {
    await overdue(budi.id, day(3));
    expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
    expect((await reload()).bimbinganBlockedAt).toBeNull();
  });

  it('keeps the old 1-hour deadline for bookings that existed before the rule (migration)', async () => {
    // Starts in about 5 hours, so a 24-hour deadline has passed but a 1-hour one has not.
    const startsAt = new Date(Date.now() + 5 * 60 * 60 * 1000);
    const wib = new Date(startsAt.getTime() + 7 * 60 * 60 * 1000).toISOString();
    await prisma.scheduleActivity.update({
      where: { id: activityId },
      data: { startTime: wib.slice(11, 16), endTime: '23:59' },
    });
    const legacy = await overdue(budi.id, wib.slice(0, 10), {
      fillDeadlineHours: 1,
    });

    expect(await schedule.cancelOverdueNoShowBookings()).toBe(0);
    await prisma.scheduleBooking.update({
      where: { id: legacy.id },
      data: { fillDeadlineHours: 24 },
    });
    expect(await schedule.cancelOverdueNoShowBookings()).toBe(1);
  });

  it('stores 24 as the deadline of every new booking', async () => {
    const booking = await prisma.scheduleBooking.create({
      data: {
        scheduleActivityId: activityId,
        thesisStudentId: budi.id,
        date: new Date(`${day(10)}T00:00:00.000Z`),
      },
    });
    expect(booking.fillDeadlineHours).toBe(24);
  });

  describe('lifting the block', () => {
    it('clears it, stops earlier misses from counting and emails the student', async () => {
      await overdue(budi.id, day(-6));
      await overdue(budi.id, day(-2));
      await schedule.cancelOverdueNoShowBookings();
      expect((await reload()).bimbinganBlockPermanent).toBe(true);

      await students.unblockBimbingan(budi.id);

      const student = await reload();
      expect(student.bimbinganBlockedAt).toBeNull();
      expect(student.bimbinganBlockPermanent).toBe(false);
      expect(student.bimbinganUnblockedAt).not.toBeNull();
      expect(mailer.notifyStudentBimbinganUnblocked).toHaveBeenCalledTimes(1);

      // The two misses from before no longer count: one new miss is only a temporary block.
      await overdue(budi.id, day(-1));
      await schedule.cancelOverdueNoShowBookings();
      expect((await reload()).bimbinganBlockPermanent).toBe(false);
      expect((await reload()).bimbinganBlockedUntil).not.toBeNull();
    });

    it('refuses to lift a block that is not there', async () => {
      await expect(students.unblockBimbingan(budi.id)).rejects.toThrow(
        'sedang tidak diblokir',
      );
    });

    it('lifts a temporary block as well', async () => {
      await overdue(budi.id, day(-2));
      await schedule.cancelOverdueNoShowBookings();
      await students.unblockBimbingan(budi.id);
      expect((await reload()).bimbinganBlockedAt).toBeNull();
    });
  });

  describe('undoing a dosen cancellation', () => {
    const cancelled = (date: string, extra: object = {}) => {
      const at = new Date();
      return overdue(budi.id, date, {
        noShowAt: at,
        cancelledAt: at,
        cancelledReason: 'salah pencet',
        // Made well before, so the 3-hour grace is not what keeps it alive.
        ...extra,
      });
    };

    it('brings the booking back and counts no miss against the student', async () => {
      const booking = await cancelled(day(5));
      await prisma.thesisProgress.create({
        data: {
          thesisStudentId: budi.id,
          date: new Date(`${day(5)}T00:00:00.000Z`),
          notes: 'sudah diisi',
          cancelledAt: booking.cancelledAt,
        },
      });

      await schedule.restoreBookingByDosen(activityId, booking.id);

      const restored = await prisma.scheduleBooking.findUniqueOrThrow({
        where: { id: booking.id },
      });
      expect(restored.noShowAt).toBeNull();
      expect(restored.cancelledAt).toBeNull();
      expect(restored.cancelledReason).toBeNull();
      const progress = await prisma.thesisProgress.findFirstOrThrow({
        where: { thesisStudentId: budi.id },
      });
      expect(progress.cancelledAt).toBeNull();
      expect((await reload()).bimbinganBlockedAt).toBeNull();
    });

    it('refuses a booking the sweep cancelled (that is a miss, forgiven another way)', async () => {
      const booking = await cancelled(day(-3), {
        autoCancelledAt: new Date(),
        cancelledAt: null,
      });
      await expect(
        schedule.restoreBookingByDosen(activityId, booking.id),
      ).rejects.toThrow(/tidak sedang dibatalkan|Beri kelonggaran/);
    });

    it('refuses a booking that is not cancelled', async () => {
      const booking = await overdue(budi.id, day(5));
      await expect(
        schedule.restoreBookingByDosen(activityId, booking.id),
      ).rejects.toThrow('tidak sedang dibatalkan');
    });

    it('refuses once the riwayat deadline has passed, instead of letting the sweep void it', async () => {
      const booking = await cancelled(day(-1));
      await expect(
        schedule.restoreBookingByDosen(activityId, booking.id),
      ).rejects.toThrow('Batas pengisian riwayat');
      const still = await prisma.scheduleBooking.findUniqueOrThrow({
        where: { id: booking.id },
      });
      expect(still.noShowAt).not.toBeNull();
    });

    it('refuses when the seat has been taken in the meantime', async () => {
      await prisma.scheduleActivity.update({
        where: { id: activityId },
        data: { quota: 1 },
      });
      const booking = await cancelled(day(5));
      const ani = await prisma.thesisStudent.create({
        data: {
          nim: '121450002',
          name: 'Ani',
          email: 'ani@student.itera.ac.id',
        },
      });
      await overdue(ani.id, day(5));

      await expect(
        schedule.restoreBookingByDosen(activityId, booking.id),
      ).rejects.toThrow(/Kuota/);
      const still = await prisma.scheduleBooking.findUniqueOrThrow({
        where: { id: booking.id },
      });
      expect(still.noShowAt).not.toBeNull();
      expect(still.cancelledAt).not.toBeNull();
    });
  });

  describe('what the student and the admin see', () => {
    it('shows the block in the bell, then the lifting of it', async () => {
      await overdue(budi.id, day(-2));
      await schedule.cancelOverdueNoShowBookings();

      let items = (await students.getMyNotifications(budi.email)).items;
      expect(items.map((item) => item.kind)).toContain('bimbingan_blocked');

      await students.unblockBimbingan(budi.id);
      items = (await students.getMyNotifications(budi.email)).items;
      expect(items.map((item) => item.kind)).toContain('bimbingan_unblocked');
      expect(items.map((item) => item.kind)).not.toContain('bimbingan_blocked');
    });

    it('lists the block on the admin table row', async () => {
      await overdue(budi.id, day(-6));
      await overdue(budi.id, day(-2));
      await schedule.cancelOverdueNoShowBookings();

      const rows = await students.findAllWithProgress();
      expect(
        rows.find((row) => row.id === budi.id)?.bimbinganBlock,
      ).toMatchObject({
        kind: 'permanent',
        until: null,
      });
    });

    it('shows each fill reminder in the bell with its deadline', async () => {
      const date = day(2);
      const booking = await overdue(budi.id, date, {
        fillReminder48SentAt: new Date(),
        fillReminder27SentAt: new Date(),
      });
      expect(booking.id).toBeDefined();

      const items = (await students.getMyNotifications(budi.email)).items;
      const reminders = items.filter((item) => item.kind === 'fill_reminder');
      expect(reminders).toHaveLength(2);
      expect(reminders[0].message).toContain('batas pengisian');
    });
  });
});
