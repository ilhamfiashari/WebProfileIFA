import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { PrismaService } from '../prisma/prisma.service';
import { ScheduleActivitiesService } from '../schedule-activities/schedule-activities.service';
import type { ThesisNotificationMailer } from './thesis-notification-mailer';
import { ThesisStudentsService } from './thesis-students.service';

// Real SQLite + real migrations: "finished students lose access" is only true
// if every self-service path actually goes through the guard, which a mocked
// client can't show.
describe("finishing a student's bimbingan", () => {
  let workDir: string;
  let prisma: PrismaClient;
  let students: ThesisStudentsService;
  let schedule: ScheduleActivitiesService;

  beforeAll(() => {
    workDir = mkdtempSync(join(tmpdir(), 'thesis-completion-spec-'));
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
    for (const table of [
      'scheduleBooking',
      'scheduleActivity',
      'plagiarismCheckRequest',
      'thesisStudent',
    ] as const) {
      await (
        prisma[table] as unknown as { deleteMany: () => Promise<unknown> }
      ).deleteMany();
    }
    const db = prisma as unknown as PrismaService;
    const mailer = {} as unknown as ThesisNotificationMailer;
    students = new ThesisStudentsService(db, mailer);
    schedule = new ScheduleActivitiesService(db, mailer, students);
  });

  const seed = (over: Record<string, unknown> = {}) =>
    prisma.thesisStudent.create({
      data: {
        nim: '121450001',
        name: 'Budi',
        email: 'budi@student.itera.ac.id',
        ...over,
      },
    });

  const submitCheck = (thesisStudentId: string, status = 'Menunggu') =>
    prisma.plagiarismCheckRequest.create({
      data: {
        thesisStudentId,
        driveFolderLink: 'https://drive.google.com/x',
        examDate: new Date('2026-10-01'),
        bapDocumentName: 'bap.pdf',
        status,
      },
    });

  describe('completeGuidance', () => {
    it('refuses until the student has submitted a plagiarism check', async () => {
      const student = await seed();
      await expect(students.completeGuidance(student.id)).rejects.toThrow(
        'belum mengajukan cek plagiarisme',
      );
      expect(
        (
          await prisma.thesisStudent.findUniqueOrThrow({
            where: { id: student.id },
          })
        ).status,
      ).toBe('Berjalan');
    });

    it('marks Selesai once a check exists, whatever its review status', async () => {
      const student = await seed();
      await submitCheck(student.id, 'Menunggu');
      const done = await students.completeGuidance(student.id);
      expect(done.status).toBe('Selesai');
    });

    it('is idempotent, and only ever touches the one student', async () => {
      const a = await seed();
      const b = await seed({
        nim: '121450002',
        email: 'siti@student.itera.ac.id',
      });
      await submitCheck(a.id);
      await students.completeGuidance(a.id);
      await students.completeGuidance(a.id);
      expect(
        (await prisma.thesisStudent.findUniqueOrThrow({ where: { id: b.id } }))
          .status,
      ).toBe('Berjalan');
    });

    it('rejects an unknown student', async () => {
      await expect(students.completeGuidance('nope')).rejects.toThrow(
        'not found',
      );
    });

    it('can be undone with reopenGuidance', async () => {
      const student = await seed();
      await submitCheck(student.id);
      await students.completeGuidance(student.id);
      expect((await students.reopenGuidance(student.id)).status).toBe(
        'Berjalan',
      );
      // Reopening a running student is a no-op, not an error.
      expect((await students.reopenGuidance(student.id)).status).toBe(
        'Berjalan',
      );
    });
  });

  describe('access after finishing', () => {
    async function finished() {
      const student = await seed();
      await submitCheck(student.id);
      await students.completeGuidance(student.id);
      return student;
    }

    it('findByEmail refuses a finished student, but a running one still works', async () => {
      const running = await seed({
        nim: '121450009',
        email: 'aktif@student.itera.ac.id',
      });
      await expect(students.findByEmail(running.email!)).resolves.toMatchObject(
        {
          id: running.id,
        },
      );

      const done = await finished();
      await expect(students.findByEmail(done.email!)).rejects.toMatchObject({
        status: 403,
      });
    });

    it('is case-insensitive, so the email casing cannot dodge the guard', async () => {
      const done = await finished();
      await expect(
        students.findByEmail(done.email!.toUpperCase()),
      ).rejects.toMatchObject({ status: 403 });
    });

    it('still lets the profile read through, so the dashboard can say "selesai"', async () => {
      const done = await finished();
      await expect(
        students.findByEmail(done.email!, { allowFinished: true }),
      ).resolves.toMatchObject({ status: 'Selesai' });
    });

    it('closes booking, listing and cancelling sessions', async () => {
      const done = await finished();
      const activity = await prisma.scheduleActivity.create({
        data: {
          title: 'Bimbingan',
          category: 'Bimbingan',
          dayOfWeek: 1,
          startTime: '09:00',
          endTime: '10:00',
          startDate: new Date(),
          quota: 5,
        },
      });
      const booking = await prisma.scheduleBooking.create({
        data: {
          scheduleActivityId: activity.id,
          date: new Date(Date.now() + 86_400_000),
          thesisStudentId: done.id,
        },
      });

      await expect(
        schedule.selfBook(activity.id, '2099-01-01', done.email!),
      ).rejects.toMatchObject({ status: 403 });
      await expect(schedule.listMyBookings(done.email!)).rejects.toMatchObject({
        status: 403,
      });
      await expect(
        schedule.selfCancelBooking(booking.id, done.email!),
      ).rejects.toMatchObject({ status: 403 });
    });

    it('stops the no-activity reminder emails', async () => {
      const done = await finished();
      await prisma.thesisStudent.update({
        where: { id: done.id },
        data: { createdAt: new Date(Date.now() - 200 * 86_400_000) },
      });
      const sent: string[] = [];
      const db = prisma as unknown as PrismaService;
      const svc = new ThesisStudentsService(db, {
        notifyStudentNoActivity: ({ to }: { to: string }) => {
          sent.push(to);
          return Promise.resolve();
        },
      } as unknown as ThesisNotificationMailer);
      await svc.checkAndSendNoActivityReminders();
      expect(sent).toEqual([]);
    });
  });

  describe('admin list', () => {
    it("reports each student's plagiarism-check count and latest status", async () => {
      const a = await seed();
      const b = await seed({
        nim: '121450002',
        email: 'siti@student.itera.ac.id',
      });
      await submitCheck(a.id, 'Perlu Revisi');
      await new Promise((r) => setTimeout(r, 15));
      await submitCheck(a.id, 'Disetujui');

      const list = await students.findAllWithProgress();
      const rowA = list.find((row) => row.id === a.id)!;
      const rowB = list.find((row) => row.id === b.id)!;
      expect(rowA.plagiarismCheckCount).toBe(2);
      expect(rowA.latestPlagiarismStatus).toBe('Disetujui');
      expect(rowB.plagiarismCheckCount).toBe(0);
      expect(rowB.latestPlagiarismStatus).toBeNull();
    });
  });
});
