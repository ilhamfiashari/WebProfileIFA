import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { normalizeLocale } from '../common/i18n';
import type { PrismaService } from '../prisma/prisma.service';
import { UserAccountMailer } from '../user-account/user-account-mailer';
import { UserActivityService } from '../user-account/user-activity.service';
import { UserMfaService } from '../user-account/user-mfa.service';
import { UserPassphraseService } from '../user-account/user-passphrase.service';
import { UserSessionsService } from '../user-account/user-sessions.service';
import { UserSettingsService } from '../user-account/user-settings.service';
import { type EmailSpec, renderBilingualEmail } from './student-email';
import { studentEmailCopy } from './student-email-copy';
import type { ThesisNotificationMailer } from './thesis-notification-mailer';
import { ThesisStudentsService } from './thesis-students.service';
import type { SecurityAlertService } from '../security-alerts/security-alert.service';

const noAlerts = {
  onEvent: () => Promise.resolve(),
  onLoginLocated: () => Promise.resolve(),
} as unknown as SecurityAlertService;

/** One language only (the twin is identical, so it is not repeated). */
const renderEmail = (single: EmailSpec) =>
  renderBilingualEmail({ category: 'bimbingan', id: single, en: single });

// Words that only occur in the Indonesian copy: their presence in an English
// email or notification means a string was missed.
const INDONESIAN_MARKERS =
  /\b(halo|kamu|jadwal|bimbingan|dosen|silakan|segera|tidak|sudah|belum|untuk|yang|riwayat|tanggal|pukul|catatan)\b/i;

describe('student language (id / en)', () => {
  let workDir: string;
  let prisma: PrismaClient;
  let students: ThesisStudentsService;
  let settings: UserSettingsService;

  beforeAll(() => {
    process.env.INTERNAL_API_SECRET =
      'test-secret-that-is-at-least-32-characters-long';
    workDir = mkdtempSync(join(tmpdir(), 'student-i18n-spec-'));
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
      'plagiarismCheckRequest',
      'thesisDocument',
      'thesisProgress',
      'scheduleBooking',
      'scheduleActivity',
      'userSession',
      'thesisStudentRequest',
      'thesisStudent',
    ] as const) {
      await (
        prisma[table] as unknown as { deleteMany: () => Promise<unknown> }
      ).deleteMany();
    }
    const db = prisma as unknown as PrismaService;
    students = new ThesisStudentsService(db, {
      notifyAdminNewRegistrationRequest: () => Promise.resolve(),
    } as unknown as ThesisNotificationMailer);
    const sessions = new UserSessionsService(db);
    const activity = new UserActivityService(db, noAlerts);
    const mailer = { sendVerificationCode: jest.fn() };
    const mfa = new UserMfaService(
      db,
      sessions,
      mailer as unknown as UserAccountMailer,
      activity,
    );
    settings = new UserSettingsService(
      db,
      mfa,
      sessions,
      mailer as unknown as UserAccountMailer,
      activity,
      new UserPassphraseService(db, sessions, mfa, activity),
    );
  });

  describe('normalizeLocale', () => {
    it('only ever yields a supported language', () => {
      expect(normalizeLocale('en')).toBe('en');
      expect(normalizeLocale('id')).toBe('id');
      for (const junk of ['fr', 'EN', '', null, undefined, 42, {}]) {
        expect(normalizeLocale(junk)).toBe('id');
      }
    });
  });

  describe('preference', () => {
    const seed = () =>
      prisma.thesisStudent.create({
        data: {
          nim: '121450001',
          name: 'Budi',
          email: 'budi@student.itera.ac.id',
        },
      });

    it('defaults to Indonesian, persists a change, and reads back', async () => {
      await seed();
      expect(
        (await settings.getSettings('budi@student.itera.ac.id', undefined))
          .locale,
      ).toBe('id');

      const saved = await settings.updatePreferences(
        'budi@student.itera.ac.id',
        {
          locale: 'en',
        },
      );
      expect(saved.locale).toBe('en');
      expect(
        (await settings.getSettings('budi@student.itera.ac.id', undefined))
          .locale,
      ).toBe('en');
    });

    it('is not an accepted way to store an arbitrary string', async () => {
      const student = await seed();
      await settings.updatePreferences('budi@student.itera.ac.id', {
        locale: 'klingon',
      });
      // normalised, never stored raw
      expect(
        (
          await prisma.thesisStudent.findUniqueOrThrow({
            where: { id: student.id },
          })
        ).locale,
      ).toBe('id');
    });

    it('changing only the language leaves the notification toggles alone', async () => {
      const student = await seed();
      await prisma.thesisStudent.update({
        where: { id: student.id },
        data: { notifyReminderEnabled: false },
      });
      await settings.updatePreferences('budi@student.itera.ac.id', {
        locale: 'en',
      });
      const row = await prisma.thesisStudent.findUniqueOrThrow({
        where: { id: student.id },
      });
      expect(row.notifyReminderEnabled).toBe(false);
      expect(row.notifyEmailEnabled).toBe(true);
    });

    it('is exposed on the profile read the dashboard uses', async () => {
      const student = await seed();
      await prisma.thesisStudent.update({
        where: { id: student.id },
        data: { locale: 'en' },
      });
      const found = await students.findByEmail('budi@student.itera.ac.id', {
        allowFinished: true,
      });
      expect(normalizeLocale(found.locale)).toBe('en');
    });
  });

  describe('registration request', () => {
    it("remembers the applicant's language for the approve/reject email", async () => {
      await students.submitRequest({
        nim: '121450777',
        name: 'Ani',
        email: 'ani.121450777@student.itera.ac.id',
        thesisTitle: 'Judul',
        locale: 'en',
      } as never);
      const request = await prisma.thesisStudentRequest.findFirstOrThrow();
      expect(request.locale).toBe('en');
    });
  });

  describe('notification bell', () => {
    async function withReviewedProgress(locale: string) {
      const student = await prisma.thesisStudent.create({
        data: {
          nim: '121450001',
          name: 'Budi',
          email: 'budi@student.itera.ac.id',
          locale,
        },
      });
      await prisma.thesisProgress.create({
        data: {
          thesisStudentId: student.id,
          date: new Date(),
          status: 'Perlu Revisi',
          dosenNotes: 'Perbaiki bab 2',
        },
      });
      await prisma.plagiarismCheckRequest.create({
        data: {
          thesisStudentId: student.id,
          driveFolderLink: 'https://drive.google.com/x',
          examDate: new Date(),
          bapDocumentName: 'bap.pdf',
          status: 'Disetujui',
          reviewedAt: new Date(),
        },
      });
      await prisma.thesisDocument.create({
        data: {
          thesisStudentId: student.id,
          category: 'Bab I - Pendahuluan',
          driveLink: 'https://drive.google.com/y',
          status: 'Disetujui',
          reviewedAt: new Date(),
        },
      });
      return student;
    }

    it("speaks English to an English student, and keeps the dosen's own note verbatim", async () => {
      await withReviewedProgress('en');
      const { items } = await students.getMyNotifications(
        'budi@student.itera.ac.id',
      );
      const titles = items.map((item) => item.title);

      expect(titles).toContain("Supervisor's notes · Needs revision");
      expect(titles).toContain('Plagiarism check result · Approved');
      expect(titles).toContain('Document Chapter I - Introduction · Approved');
      for (const title of titles) expect(title).not.toMatch(INDONESIAN_MARKERS);
      // User-written content is never translated.
      expect(
        items.find((item) => item.kind === 'progress_reviewed')?.message,
      ).toBe('Perbaiki bab 2');
    });

    it('still speaks Indonesian to everyone else', async () => {
      await withReviewedProgress('id');
      const { items } = await students.getMyNotifications(
        'budi@student.itera.ac.id',
      );
      expect(items.map((item) => item.title)).toContain(
        'Catatan dosen · Perlu Revisi',
      );
    });
  });

  describe('emails', () => {
    const url = 'https://example.com/dashboard';
    const samples = (locale: 'id' | 'en') => ({
      reviewed: studentEmailCopy.reviewed(locale, {
        name: 'Budi',
        date: '2026-09-16',
        status: 'Disetujui',
        dosenNotes: 'Bagus <b>x</b>',
        url,
      }),
      noActivity: studentEmailCopy.noActivity(locale, {
        name: 'Budi',
        weeks: 9,
        url,
      }),
      fillReminder: studentEmailCopy.fillReminder(locale, {
        name: 'Budi',
        date: '2026-09-16',
        start: '09:00',
        end: '10:00',
        location: 'Lab 1',
        bimbinganMode: 'sync_luring',
        stage: 'first',
        deadline: new Date('2026-09-15T02:00:00.000Z'),
        url,
      }),
      sessionReminder: studentEmailCopy.sessionReminder(locale, {
        name: 'Budi',
        date: '2026-09-16',
        start: '09:00',
        end: '10:00',
        location: 'Lab 1',
        bimbinganMode: 'sync_luring',
        nextChapter: 'Bab II - Tinjauan Pustaka',
        url,
      }),
      bookingCancelled: studentEmailCopy.bookingCancelled(locale, {
        name: 'Budi',
        date: '2026-09-16',
        start: '09:00',
        end: '10:00',
        location: 'Lab 1',
        url,
      }),
      scheduleAvailable: studentEmailCopy.scheduleAvailable(locale, {
        activities: [
          {
            title: 'Slot A',
            date: '2026-09-16',
            startTime: '09:00',
            endTime: '10:00',
            location: 'Lab 1',
            quota: 5,
            asyncQuota: null,
          },
        ],
        url,
      }),
      requestApproved: studentEmailCopy.requestApproved(locale, {
        name: 'Budi',
        url,
      }),
      requestRejected: studentEmailCopy.requestRejected(locale, {
        name: 'Budi',
        reason: 'Data salah',
      }),
      plagiarismReviewed: studentEmailCopy.plagiarismReviewed(locale, {
        name: 'Budi',
        status: 'Perlu Revisi',
        dosenNotes: null,
        url,
      }),
      lateFillGranted: studentEmailCopy.lateFillGranted(locale, {
        name: 'Budi',
        date: '2026-09-16',
        start: '09:00',
        end: '10:00',
        until: new Date('2026-09-17T10:00:00Z'),
        note: null,
        url,
      }),
      progressReopened: studentEmailCopy.progressReopened(locale, {
        name: 'Budi',
        date: '2026-09-16',
        until: new Date('2026-09-17T10:00:00Z'),
        url,
      }),
      extraBookingPast: studentEmailCopy.extraBooking(locale, {
        name: 'Budi',
        date: '2026-09-16',
        start: '09:00',
        end: '10:00',
        location: 'Lab 1',
        bimbinganMode: null,
        until: new Date('2026-09-17T10:00:00Z'),
        url,
        past: true,
      }),
    });

    it('every email exists in both languages with a subject, heading and body', () => {
      for (const locale of ['id', 'en'] as const) {
        for (const [kind, spec] of Object.entries(samples(locale))) {
          expect(spec.subject).toBeTruthy();
          expect(spec.heading).toBeTruthy();
          expect(spec.paragraphs.length).toBeGreaterThan(0);
          expect(kind).toBeTruthy();
        }
      }
    });

    it('the English emails contain no Indonesian copy (user data aside)', () => {
      for (const [kind, spec] of Object.entries(samples('en'))) {
        const { subject, text } = renderEmail(spec);
        // Strip the fixtures that are user data on purpose.
        const own = text
          .replace(/Bagus <b>x<\/b>/g, '')
          .replace(/Data salah/g, '')
          .replace(/Bab II - Tinjauan Pustaka/g, '');
        expect({
          kind,
          subject: subject.match(INDONESIAN_MARKERS)?.[0],
        }).toEqual({ kind, subject: undefined });
        expect({ kind, hit: own.match(INDONESIAN_MARKERS)?.[0] }).toEqual({
          kind,
          hit: undefined,
        });
      }
    });

    it('the Indonesian emails keep their original wording', () => {
      const { subject } = renderEmail(samples('id').reviewed);
      expect(subject).toBe('Catatan dosen untuk bimbingan 2026-09-16');
      expect(renderEmail(samples('id').requestApproved).subject).toBe(
        'Pendaftaran bimbingan kamu disetujui',
      );
    });

    it('escapes user-supplied text in the HTML but not in the plain text', () => {
      const { html, text } = renderEmail(samples('en').reviewed);
      expect(html).toContain('Bagus &lt;b&gt;x&lt;/b&gt;');
      expect(html).not.toContain('<b>x</b>');
      expect(text).toContain('Bagus <b>x</b>');
    });

    it('translates the status shown in the email', () => {
      expect(renderEmail(samples('en').plagiarismReviewed).subject).toBe(
        'Your plagiarism check result: Needs revision',
      );
      expect(renderEmail(samples('id').plagiarismReviewed).subject).toBe(
        'Hasil cek plagiarisme kamu: Perlu Revisi',
      );
    });
  });
});
