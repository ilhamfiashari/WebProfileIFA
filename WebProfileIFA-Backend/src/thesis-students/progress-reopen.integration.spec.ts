import { PrismaClient } from '@prisma/client';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { PrismaService } from '../prisma/prisma.service';
import { ProgressRevisionsService } from './progress-revisions.service';
import type { ThesisNotificationMailer } from './thesis-notification-mailer';
import {
  REOPEN_EDIT_WINDOW_MS,
  ThesisStudentsService,
} from './thesis-students.service';

// "Buka edit 24 jam": the dosen reopens one riwayat entry after its session.
// Real SQLite + real migrations; only Date is faked, so the 24 hours can be
// fast-forwarded without touching timers or promises.
describe('dosen reopens a riwayat entry for 24 hours', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let service: ThesisStudentsService;
  let revisions: ProgressRevisionsService;
  const mailer = {
    notifyStudentProgressReopened: jest.fn().mockResolvedValue(undefined),
    notifyAdminNewProgress: jest.fn().mockResolvedValue(undefined),
    notifyAdminRevisionRequest: jest.fn().mockResolvedValue(undefined),
  };

  // Monday 2 Nov 2026, session 09:00-10:00 WIB. "Now" is pinned to Thursday
  // 5 Nov 2026 12:00 WIB, well after it.
  const DAY = '2026-11-02';
  const NOW = new Date('2026-11-05T05:00:00.000Z');
  let activityId: string;
  let budi: { id: string; email: string };

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), 'reopen-spec-'));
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
      'progressRevisionRequest',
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
    revisions = new ProgressRevisionsService(
      prisma as unknown as PrismaService,
      service,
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
          startDate: new Date('2026-10-05T00:00:00.000Z'),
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

  const book = (date = DAY, extra: object = {}) =>
    prisma.scheduleBooking.create({
      data: {
        scheduleActivityId: activityId,
        thesisStudentId: budi.id,
        date: new Date(`${date}T00:00:00.000Z`),
        ...extra,
      },
    });

  /** A riwayat the student filled without a keterangan, already reviewed. */
  const reviewedEntry = async (date = DAY, extra: object = {}) => {
    await book(date);
    return prisma.thesisProgress.create({
      data: {
        thesisStudentId: budi.id,
        date: new Date(`${date}T00:00:00.000Z`),
        notes: null,
        driveLink: 'https://drive.google.com/a',
        dosenNotes: 'Lengkapi keterangan',
        status: 'Perlu Revisi',
        ...extra,
      },
    });
  };

  const edit = (progressId: string, fields: object) =>
    service.updateProgress(progressId, {
      email: budi.email,
      ...fields,
    } as never);

  const later = (ms: number) => jest.setSystemTime(new Date(Date.now() + ms));

  describe('pressing the button', () => {
    it('opens a server-computed 24h window, emails the student and returns it', async () => {
      const entry = await reviewedEntry();
      const result = await service.reopenProgressEdit(entry.id);

      expect(result.reopenedAt.getTime()).toBe(NOW.getTime());
      expect(result.reopenedUntil.getTime()).toBe(
        NOW.getTime() + REOPEN_EDIT_WINDOW_MS,
      );
      const row = await prisma.thesisProgress.findUniqueOrThrow({
        where: { id: entry.id },
      });
      expect(row.reopenedUntil?.getTime()).toBe(result.reopenedUntil.getTime());
      // The late-fill marker keeps its own meaning.
      expect(row.lateFillUntil).toBeNull();
      expect(mailer.notifyStudentProgressReopened).toHaveBeenCalledWith(
        expect.objectContaining({
          to: budi.email,
          date: DAY,
          until: result.reopenedUntil,
        }),
      );
      expect(result.emailed).toBe(true);
    });

    it('sets a fresh 24h window on every press', async () => {
      const entry = await reviewedEntry();
      await service.reopenProgressEdit(entry.id);
      later(30 * 60 * 60 * 1000); // the first window has lapsed
      const again = await service.reopenProgressEdit(entry.id);
      expect(again.reopenedUntil.getTime()).toBe(
        Date.now() + REOPEN_EDIT_WINDOW_MS,
      );
      await expect(edit(entry.id, { notes: 'lagi' })).resolves.toBeTruthy();
    });

    it('does not email a student who turned emails off', async () => {
      const entry = await reviewedEntry();
      await prisma.thesisStudent.update({
        where: { id: budi.id },
        data: { notifyEmailEnabled: false },
      });
      const result = await service.reopenProgressEdit(entry.id);
      expect(mailer.notifyStudentProgressReopened).not.toHaveBeenCalled();
      expect(result.emailed).toBe(false);
    });

    it('withdraws a pending revision request, since the student now edits directly', async () => {
      const entry = await reviewedEntry();
      const request = await revisions.create(entry.id, budi.email, {
        notes: 'Keterangan yang lupa diisi',
        reason: 'lupa isi keterangan',
      });
      const result = await service.reopenProgressEdit(entry.id);
      expect(result.withdrawnRevisions).toBe(1);
      const row = await prisma.progressRevisionRequest.findUniqueOrThrow({
        where: { id: request.id },
      });
      expect(row.status).toBe('Dibatalkan');
    });
  });

  describe('refusals are clear 4xx answers, never a 500', () => {
    it('404 for an unknown entry', async () => {
      await expect(service.reopenProgressEdit('nope')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it("400 when the student's bimbingan is finished", async () => {
      const entry = await reviewedEntry();
      await prisma.thesisStudent.update({
        where: { id: budi.id },
        data: { status: 'Selesai' },
      });
      await expect(service.reopenProgressEdit(entry.id)).rejects.toThrow(
        new BadRequestException(
          'Bimbingan mahasiswa ini sudah selesai, jadi riwayatnya tidak bisa dibuka untuk diedit.',
        ),
      );
    });

    it('400 when the session has not ended yet (also later the same day)', async () => {
      // Thursday 5 Nov: a 13:00-14:00 WIB session, now is 12:00 WIB.
      const thursday = await prisma.scheduleActivity.create({
        data: {
          title: 'Bimbingan Kamis',
          category: 'Bimbingan',
          dayOfWeek: 4,
          startTime: '13:00',
          endTime: '14:00',
          startDate: new Date('2026-10-01T00:00:00.000Z'),
          quota: 5,
        },
      });
      await prisma.scheduleBooking.create({
        data: {
          scheduleActivityId: thursday.id,
          thesisStudentId: budi.id,
          date: new Date('2026-11-05T00:00:00.000Z'),
        },
      });
      const entry = await prisma.thesisProgress.create({
        data: {
          thesisStudentId: budi.id,
          date: new Date('2026-11-05T00:00:00.000Z'),
          dosenNotes: 'ok',
        },
      });
      await expect(service.reopenProgressEdit(entry.id)).rejects.toThrow(
        'belum berakhir',
      );
      later(2 * 60 * 60 * 1000 + 1); // 14:00:00.001 WIB
      await expect(service.reopenProgressEdit(entry.id)).resolves.toBeTruthy();
    });

    it('400 for an entry of a session the dosen cancelled', async () => {
      const entry = await reviewedEntry(DAY, { cancelledAt: new Date() });
      await expect(service.reopenProgressEdit(entry.id)).rejects.toThrow(
        'dibatalkan dosen',
      );
    });

    it('falls back to the end of that WIB day when the booking is gone', async () => {
      const entry = await prisma.thesisProgress.create({
        data: {
          thesisStudentId: budi.id,
          date: new Date('2026-11-05T00:00:00.000Z'),
          dosenNotes: 'ok',
        },
      });
      await expect(service.reopenProgressEdit(entry.id)).rejects.toThrow(
        'belum berakhir',
      );
      jest.setSystemTime(new Date('2026-11-05T17:00:00.000Z')); // 00:00 WIB
      await expect(service.reopenProgressEdit(entry.id)).resolves.toBeTruthy();
    });
  });

  describe('what the student can do', () => {
    it('is locked out of a reviewed entry before the dosen reopens it', async () => {
      const entry = await reviewedEntry();
      await expect(edit(entry.id, { notes: 'x' })).rejects.toThrow(
        'sudah diberi catatan dosen',
      );
    });

    it('edits notes, link and documents inside the window; the entry waits for a fresh review', async () => {
      const entry = await reviewedEntry();
      await service.reopenProgressEdit(entry.id);

      const updated = await edit(entry.id, {
        notes: 'Membahas Bab II, revisi tinjauan pustaka',
        driveLink: 'https://drive.google.com/b',
      });
      expect(updated.notes).toBe('Membahas Bab II, revisi tinjauan pustaka');
      expect(updated.driveLink).toBe('https://drive.google.com/b');
      expect(updated.status).toBe('Menunggu');
      // The earlier review stays on record.
      expect(updated.dosenNotes).toBe('Lengkapi keterangan');

      const doc = await service.addDocument(budi.id, {
        email: budi.email,
        category: 'Bab II - Tinjauan Pustaka',
        driveLink: 'https://drive.google.com/doc',
        progressId: entry.id,
      } as never);
      expect(doc.thesisProgressId).toBe(entry.id);
    });

    it('cannot move the entry to another date or delete a reviewed one', async () => {
      const entry = await reviewedEntry();
      await book('2026-10-26');
      await service.reopenProgressEdit(entry.id);
      await expect(edit(entry.id, { date: '2026-10-26' })).rejects.toThrow(
        'tidak bisa diubah',
      );
      await expect(
        service.removeProgress(entry.id, budi.email),
      ).rejects.toThrow('sudah diberi catatan dosen');
    });

    it('is locked again once the 24 hours are over', async () => {
      const entry = await reviewedEntry();
      await service.reopenProgressEdit(entry.id);
      later(REOPEN_EDIT_WINDOW_MS - 1);
      await expect(edit(entry.id, { notes: 'masih' })).resolves.toBeTruthy();
      later(1);
      await expect(edit(entry.id, { notes: 'telat' })).rejects.toThrow(
        'terkunci lagi',
      );
      await expect(
        service.addDocument(budi.id, {
          email: budi.email,
          category: 'Bab I - Pendahuluan',
          driveLink: 'https://drive.google.com/x',
          progressId: entry.id,
        } as never),
      ).rejects.toThrow('terkunci lagi');
    });

    it('locks an unreviewed entry too once its reopen window lapses', async () => {
      await book();
      const entry = await prisma.thesisProgress.create({
        data: {
          thesisStudentId: budi.id,
          date: new Date(`${DAY}T00:00:00.000Z`),
        },
      });
      await service.reopenProgressEdit(entry.id);
      later(REOPEN_EDIT_WINDOW_MS + 1);
      await expect(edit(entry.id, { notes: 'x' })).rejects.toThrow(
        'terkunci lagi',
      );
      await expect(
        service.removeProgress(entry.id, budi.email),
      ).rejects.toThrow('terkunci lagi');
    });

    it('reopens a late entry whose late-fill window had lapsed', async () => {
      await book(DAY, {
        noShowAt: new Date('2026-11-02T01:00:00.000Z'),
        lateFillGrantedAt: new Date('2026-11-03T01:00:00.000Z'),
        lateFillUntil: new Date('2026-11-04T01:00:00.000Z'),
      });
      const entry = await prisma.thesisProgress.create({
        data: {
          thesisStudentId: budi.id,
          date: new Date(`${DAY}T00:00:00.000Z`),
          lateFillUntil: new Date('2026-11-04T01:00:00.000Z'),
        },
      });
      await expect(edit(entry.id, { notes: 'x' })).rejects.toThrow(
        'sudah lewat',
      );
      await service.reopenProgressEdit(entry.id);
      await expect(
        edit(entry.id, { notes: 'Keterangan lengkap' }),
      ).resolves.toMatchObject({ notes: 'Keterangan lengkap' });
    });

    it('cannot ask for a revision while the window is open', async () => {
      const entry = await reviewedEntry();
      await service.reopenProgressEdit(entry.id);
      await expect(
        revisions.create(entry.id, budi.email, {
          notes: 'baru',
          reason: 'lupa isi keterangan',
        }),
      ).rejects.toThrow('sedang dibuka dosen');
    });
  });

  it('tells the admin view when each session ended', async () => {
    const entry = await reviewedEntry();
    const [row] = await service.listProgressForAdmin(budi.id);
    expect(row.id).toBe(entry.id);
    expect(row.sessionEndsAt.toISOString()).toBe('2026-11-02T03:00:00.000Z');
    expect(row.reopenedUntil).toBeNull();
  });
});
