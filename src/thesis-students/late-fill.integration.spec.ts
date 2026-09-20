import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { PrismaService } from '../prisma/prisma.service';
import type { ThesisNotificationMailer } from './thesis-notification-mailer';
import {
  LATE_FILL_WINDOW_MS,
  ThesisStudentsService,
} from './thesis-students.service';

// Real SQLite + real migrations. The point of this feature is what a student
// can NOT do, and every one of those refusals is a query-level rule.
describe('dosen-granted 24h late-fill', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let service: ThesisStudentsService;
  const mailer = {
    notifyStudentLateFillGranted: jest.fn().mockResolvedValue(undefined),
    notifyAdminNewProgress: jest.fn().mockResolvedValue(undefined),
  };

  const DAY = '2026-09-14';
  let activityId: string;
  let budi: { id: string; email: string };
  let siti: { id: string; email: string };

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), 'late-fill-spec-'));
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
      'thesisDocument',
      'thesisProgress',
      'scheduleBooking',
      'scheduleActivity',
      'thesisStudent',
    ] as const) {
      await (
        prisma[table] as unknown as { deleteMany: () => Promise<unknown> }
      ).deleteMany();
    }
    service = new ThesisStudentsService(
      prisma as unknown as PrismaService,
      mailer as unknown as ThesisNotificationMailer,
    );
    activityId = (
      await prisma.scheduleActivity.create({
        data: {
          title: 'Bimbingan',
          category: 'Bimbingan',
          dayOfWeek: 1,
          startTime: '09:00',
          endTime: '10:00',
          startDate: new Date('2026-09-01'),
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
    siti = (await prisma.thesisStudent.create({
      data: {
        nim: '121450002',
        name: 'Siti',
        email: 'siti@student.itera.ac.id',
      },
    })) as { id: string; email: string };
  });

  /** A booking the sweep has already auto-cancelled. */
  const noShowBooking = (studentId: string, date = DAY) =>
    prisma.scheduleBooking.create({
      data: {
        scheduleActivityId: activityId,
        thesisStudentId: studentId,
        date: new Date(`${date}T00:00:00.000Z`),
        noShowAt: new Date(),
      },
    });

  const activeBooking = (studentId: string, date = DAY) =>
    prisma.scheduleBooking.create({
      data: {
        scheduleActivityId: activityId,
        thesisStudentId: studentId,
        date: new Date(`${date}T00:00:00.000Z`),
      },
    });

  const fill = (email: string, date = DAY, extra: object = {}) =>
    service.addProgress(email === budi.email ? budi.id : siti.id, {
      email,
      date,
      notes: 'catatan',
      ...extra,
    } as never);

  describe('granting', () => {
    it('only works for an auto-cancelled booking', async () => {
      const active = await activeBooking(budi.id);
      await expect(service.grantLateFill(active.id)).rejects.toThrow(
        'tidak dibatalkan otomatis',
      );
      await expect(service.grantLateFill('nope')).rejects.toThrow('not found');
    });

    it('sets a server-computed deadline of exactly 24h and records the note', async () => {
      const booking = await noShowBooking(budi.id);
      const before = Date.now();
      const result = await service.grantLateFill(booking.id, '  sakit  ');
      const after = Date.now();

      expect(result.lateFillUntil.getTime()).toBeGreaterThanOrEqual(
        before + LATE_FILL_WINDOW_MS,
      );
      expect(result.lateFillUntil.getTime()).toBeLessThanOrEqual(
        after + LATE_FILL_WINDOW_MS,
      );
      const row = await prisma.scheduleBooking.findUniqueOrThrow({
        where: { id: booking.id },
      });
      expect(row.lateFillNote).toBe('sakit');
      expect(row.lateFillGrantedAt).toBeInstanceOf(Date);
      // The miss stays on record.
      expect(row.noShowAt).not.toBeNull();
    });

    it('can only be granted once per booking, even when clicked twice at once', async () => {
      const booking = await noShowBooking(budi.id);
      const results = await Promise.allSettled([
        service.grantLateFill(booking.id),
        service.grantLateFill(booking.id),
        service.grantLateFill(booking.id),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      await expect(service.grantLateFill(booking.id)).rejects.toThrow(
        'tidak bisa diberikan lagi',
      );
    });

    it('cannot be extended after the window lapses', async () => {
      const booking = await noShowBooking(budi.id);
      await service.grantLateFill(booking.id);
      await prisma.scheduleBooking.update({
        where: { id: booking.id },
        data: { lateFillUntil: new Date(Date.now() - 1000) },
      });
      await expect(service.grantLateFill(booking.id)).rejects.toThrow(
        'tidak bisa diberikan lagi',
      );
    });

    it('is refused for a finished student, or when the riwayat already exists', async () => {
      const finishedBooking = await noShowBooking(budi.id);
      await prisma.thesisStudent.update({
        where: { id: budi.id },
        data: { status: 'Selesai' },
      });
      await expect(service.grantLateFill(finishedBooking.id)).rejects.toThrow(
        'sudah selesai',
      );

      const sitiBooking = await noShowBooking(siti.id);
      await prisma.thesisProgress.create({
        data: {
          thesisStudentId: siti.id,
          date: new Date(`${DAY}T00:00:00.000Z`),
        },
      });
      await expect(service.grantLateFill(sitiBooking.id)).rejects.toThrow(
        'sudah tercatat',
      );
    });

    it('emails the student, unless they turned email notifications off', async () => {
      const booking = await noShowBooking(budi.id);
      await service.grantLateFill(booking.id);
      expect(mailer.notifyStudentLateFillGranted).toHaveBeenCalledWith(
        expect.objectContaining({ to: budi.email, date: DAY }),
      );

      mailer.notifyStudentLateFillGranted.mockClear();
      await prisma.thesisStudent.update({
        where: { id: siti.id },
        data: { notifyEmailEnabled: false },
      });
      const sitiBooking = await noShowBooking(siti.id);
      await service.grantLateFill(sitiBooking.id);
      expect(mailer.notifyStudentLateFillGranted).not.toHaveBeenCalled();
    });
  });

  describe('what the student can do', () => {
    it('is locked out of an auto-cancelled date until the dosen grants it', async () => {
      await noShowBooking(budi.id);
      await expect(fill(budi.email)).rejects.toThrow('otomatis dibatalkan');
    });

    it('can fill exactly that date during the window, and the entry carries the deadline', async () => {
      const booking = await noShowBooking(budi.id);
      const { lateFillUntil } = await service.grantLateFill(booking.id);

      const entry = await fill(budi.email);
      expect(entry.date.toISOString().slice(0, 10)).toBe(DAY);
      expect(entry.lateFillUntil?.getTime()).toBe(lateFillUntil.getTime());
    });

    it('is locked out again for good once the window lapses ("dianggap tidak bimbingan")', async () => {
      const booking = await noShowBooking(budi.id);
      await service.grantLateFill(booking.id);
      await prisma.scheduleBooking.update({
        where: { id: booking.id },
        data: { lateFillUntil: new Date(Date.now() - 1000) },
      });
      await expect(fill(budi.email)).rejects.toThrow(
        'dianggap tidak ada bimbingan',
      );
      expect(await prisma.thesisProgress.count()).toBe(0);
    });

    it("only opens the selected student's booking, and only that date", async () => {
      const bookingBudi = await noShowBooking(budi.id);
      await noShowBooking(siti.id); // same date, different student: not granted
      await noShowBooking(budi.id, '2026-09-21'); // other date: not granted
      await service.grantLateFill(bookingBudi.id);

      await expect(fill(siti.email)).rejects.toThrow('otomatis dibatalkan');
      await expect(fill(budi.email, '2026-09-21')).rejects.toThrow(
        'otomatis dibatalkan',
      );
      await expect(fill(budi.email, '2026-09-28')).rejects.toThrow(
        'belum terdaftar',
      );
      await expect(fill(budi.email)).resolves.toBeTruthy();
    });

    it('a normal booking is unaffected and carries no deadline', async () => {
      await activeBooking(budi.id);
      const entry = await fill(budi.email);
      expect(entry.lateFillUntil).toBeNull();
    });
  });

  describe('completing a late entry', () => {
    async function lateEntry() {
      const booking = await noShowBooking(budi.id);
      await service.grantLateFill(booking.id);
      return fill(budi.email);
    }
    const lapse = (progressId: string) =>
      prisma.thesisProgress.update({
        where: { id: progressId },
        data: { lateFillUntil: new Date(Date.now() - 1000) },
      });

    it('can be completed and its documents linked inside the window', async () => {
      const entry = await lateEntry();
      const updated = await service.updateProgress(entry.id, {
        email: budi.email,
        notes: 'lengkap',
      } as never);
      expect(updated.notes).toBe('lengkap');

      const doc = await service.addDocument(budi.id, {
        email: budi.email,
        category: 'Bab I - Pendahuluan',
        driveLink: 'https://drive.google.com/x',
        progressId: entry.id,
      } as never);
      expect(doc.thesisProgressId).toBe(entry.id);
    });

    it('cannot be edited, deleted, or given documents after the window', async () => {
      const entry = await lateEntry();
      await lapse(entry.id);

      await expect(
        service.updateProgress(entry.id, {
          email: budi.email,
          notes: 'x',
        } as never),
      ).rejects.toThrow('sudah lewat');
      await expect(
        service.removeProgress(entry.id, budi.email),
      ).rejects.toThrow('sudah lewat');
      await expect(
        service.addDocument(budi.id, {
          email: budi.email,
          category: 'Bab I - Pendahuluan',
          driveLink: 'https://drive.google.com/x',
          progressId: entry.id,
        } as never),
      ).rejects.toThrow('sudah lewat');
      expect(await prisma.thesisDocument.count()).toBe(0);
    });

    it('cannot be moved to another date, which would dodge the reopened one', async () => {
      const entry = await lateEntry();
      await activeBooking(budi.id, '2026-09-21');
      await expect(
        service.updateProgress(entry.id, {
          email: budi.email,
          date: '2026-09-21',
        } as never),
      ).rejects.toThrow('tidak bisa diubah');
    });

    it('does not restrict an ordinary entry', async () => {
      await activeBooking(budi.id);
      const entry = await fill(budi.email);
      await expect(
        service.updateProgress(entry.id, {
          email: budi.email,
          notes: 'ok',
        } as never),
      ).resolves.toBeTruthy();
    });
  });

  describe('admin view', () => {
    it("labels each booking's state", async () => {
      await activeBooking(budi.id, '2026-09-28');
      const cancelled = await noShowBooking(budi.id, '2026-09-21');
      const open = await noShowBooking(budi.id, '2026-09-14');
      await service.grantLateFill(open.id);
      const expired = await noShowBooking(budi.id, '2026-09-07');
      await service.grantLateFill(expired.id);
      await prisma.scheduleBooking.update({
        where: { id: expired.id },
        data: { lateFillUntil: new Date(Date.now() - 1000) },
      });

      const list = await service.listBookingsForAdmin(budi.id);
      const stateOf = (date: string) =>
        list.find((row) => row.date === date)?.state;
      expect(stateOf('2026-09-28')).toBe('scheduled');
      expect(stateOf('2026-09-21')).toBe('no_show');
      expect(stateOf('2026-09-14')).toBe('late_open');
      expect(stateOf('2026-09-07')).toBe('late_expired');
      expect(cancelled.id).toBeTruthy();
    });

    it("never lists another student's bookings", async () => {
      await noShowBooking(siti.id);
      expect(await service.listBookingsForAdmin(budi.id)).toEqual([]);
    });
  });
});
