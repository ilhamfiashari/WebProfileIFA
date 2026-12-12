import nodemailer from 'nodemailer';
import { buildSecurityAlert } from '../security-alerts/security-alert-copy';
import { PasswordResetMailer } from '../auth/password-reset-mailer';
import { UserAccountMailer } from '../user-account/user-account-mailer';
import { ThesisNotificationMailer } from './thesis-notification-mailer';

/**
 * Every email the backend sends goes through the one bilingual template: the branded header, the Indonesian text with its
 * English twin beneath it, one email per event. The SMTP transport is mocked, so nothing here can reach a real server.
 */

type Sent = { subject: string; text: string; html: string; to?: string };

const SMTP_ENV = {
  SMTP_HOST: 'smtp.example.test',
  SMTP_PORT: '587',
  SMTP_USER: 'user',
  SMTP_PASSWORD: 'password',
  SMTP_FROM: 'noreply@example.test',
  ADMIN_EMAIL: 'admin@example.test',
  FRONTEND_URL: 'https://app.example.test',
};

type Row<M> = {
  call: (mailer: M) => Promise<unknown>;
  /** Substrings of the HTML: the Indonesian heading and its English twin. */
  headings: [id: string, en: string];
  /** Exact lines of the plain text: an Indonesian line and its English twin. */
  lines: [id: string, en: string];
};

/** The public methods of a mailer; the private helpers are listed so a new public method without a table row fails. */
function publicMethods(prototype: object, privateHelpers: string[]): string[] {
  return Object.getOwnPropertyNames(prototype)
    .filter((name) => name !== 'constructor')
    .filter((name) => !privateHelpers.includes(name))
    .sort();
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const student = {
  to: 'budi@student.itera.ac.id',
  studentName: 'Budi',
  locale: 'id',
};
const slot = {
  date: '2026-09-16',
  startTime: '09:00',
  endTime: '10:00',
  location: 'Ruang 3',
};

const THESIS_ROWS: {
  [K in keyof ThesisNotificationMailer]: Row<ThesisNotificationMailer>;
} = {
  notifyStudentPerwalianDecision: {
    call: (m) =>
      m.notifyStudentPerwalianDecision({
        to: student.to,
        nim: '121450001',
        approved: true,
        reason: null,
      }),
    headings: ['Pengajuan disetujui', 'Request approved'],
    lines: ['Halo 121450001,', 'Hello 121450001,'],
  },
  notifyAdminPerwalianRequest: {
    call: (m) =>
      m.notifyAdminPerwalianRequest({
        nim: '121450001',
        email: student.to,
        angkatan: 2021,
        sks: null,
      }),
    headings: ['Pengajuan mahasiswa wali baru', 'New advisee request'],
    lines: ['Halo,', 'Hello,'],
  },
  notifyStudentRevisionDecided: {
    call: (m) =>
      m.notifyStudentRevisionDecided({
        to: student.to,
        studentName: 'Budi',
        date: slot.date,
        approved: true,
        dosenNotes: null,
      }),
    headings: ['Revisi disetujui', 'Revision approved'],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentAnnouncement: {
    call: (m) =>
      m.notifyStudentAnnouncement({
        to: student.to,
        studentName: 'Budi',
        title: 'Libur nasional',
        body: 'Tidak ada bimbingan.',
        urgent: false,
      }),
    // The announcement's title is the author's own text, so both headings are it.
    headings: ['Libur nasional', 'Libur nasional'],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentsScheduleAvailable: {
    call: (m) =>
      m.notifyStudentsScheduleAvailable({
        recipients: [{ email: student.to, locale: 'en' }],
        activities: [
          { title: 'Bimbingan', quota: 3, asyncQuota: null, ...slot },
        ],
      }),
    headings: ['Jadwal bimbingan terbaru tersedia', 'New supervision slots'],
    lines: ['Halo,', 'Hello,'],
  },
  notifyStudentReviewed: {
    call: (m) =>
      m.notifyStudentReviewed({
        to: student.to,
        studentName: 'Budi',
        date: slot.date,
        status: 'Disetujui',
        dosenNotes: 'Bagus.',
      }),
    headings: [
      'Catatan dosen untuk bimbingan kamu',
      'Your supervisor left notes on your session',
    ],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentNoActivity: {
    call: (m) =>
      m.notifyStudentNoActivity({
        to: student.to,
        studentName: 'Budi',
        weeksSinceImport: 4,
      }),
    headings: [
      'Belum ada bimbingan tercatat',
      'No supervision sessions recorded yet',
    ],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentFillReminder: {
    call: (m) =>
      m.notifyStudentFillReminder({
        to: student.to,
        studentName: 'Budi',
        bimbinganMode: 'sync_luring',
        stage: 'first',
        deadline: new Date('2026-09-15T02:00:00.000Z'),
        ...slot,
      }),
    headings: [
      'Belum mengisi Riwayat Bimbingan',
      'Supervision History not filled in yet',
    ],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentBimbinganBlocked: {
    call: (m) =>
      m.notifyStudentBimbinganBlocked({
        to: student.to,
        studentName: 'Budi',
        date: '2026-09-16',
        kind: 'temporary',
        until: new Date('2026-09-23T02:00:00.000Z'),
      }),
    headings: [
      'Pendaftaran bimbingan diblokir sementara',
      'Supervision booking blocked for now',
    ],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentBimbinganUnblocked: {
    call: (m) =>
      m.notifyStudentBimbinganUnblocked({
        to: student.to,
        studentName: 'Budi',
      }),
    headings: [
      'Pendaftaran bimbingan dibuka kembali',
      'Supervision booking is open again',
    ],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentSessionReminder: {
    call: (m) =>
      m.notifyStudentSessionReminder({
        to: student.to,
        studentName: 'Budi',
        bimbinganMode: 'sync_daring',
        nextChapter: 'Bab II',
        ...slot,
      }),
    headings: [
      'Bimbingan kamu dimulai 1 jam lagi',
      'Your supervision session starts in 1 hour',
    ],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentBookingCancelled: {
    call: (m) =>
      m.notifyStudentBookingCancelled({
        to: student.to,
        studentName: 'Budi',
        ...slot,
      }),
    headings: [
      'Jadwal bimbingan dibatalkan otomatis',
      'Supervision slot cancelled automatically',
    ],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentExtraBooking: {
    call: (m) =>
      m.notifyStudentExtraBooking({
        to: student.to,
        studentName: 'Budi',
        bimbinganMode: 'sync_luring',
        until: new Date('2026-09-17T09:00:00Z'),
        ...slot,
      }),
    headings: [
      'Kamu ditambahkan ke sesi bimbingan',
      'You were added to a supervision session',
    ],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentSeatModeChanged: {
    call: (m) =>
      m.notifyStudentSeatModeChanged({
        ...student,
        ...slot,
        fromMode: 'async',
        toMode: 'sync_luring',
      }),
    headings: ['Mode bimbingan diganti', 'Supervision mode changed'],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentLateFillGranted: {
    call: (m) =>
      m.notifyStudentLateFillGranted({
        to: student.to,
        studentName: 'Budi',
        until: new Date('2026-09-17T09:00:00Z'),
        note: null,
        ...slot,
      }),
    headings: [
      'Pengisian riwayat dibuka kembali',
      'Supervision History reopened',
    ],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentProgressReopened: {
    call: (m) =>
      m.notifyStudentProgressReopened({
        to: student.to,
        studentName: 'Budi',
        date: '2026-09-16',
        until: new Date('2026-09-17T09:00:00Z'),
      }),
    headings: ['Riwayat dibuka untuk diedit', 'History entry open for editing'],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentRequestApproved: {
    call: (m) =>
      m.notifyStudentRequestApproved({
        to: student.to,
        studentName: 'Budi',
      }),
    headings: [
      'Pendaftaran bimbingan kamu disetujui',
      'Your supervision registration was approved',
    ],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentGroupInvite: {
    call: (m) =>
      m.notifyStudentGroupInvite({
        to: student.to,
        inviterName: 'Sari',
        bimbinganMode: 'sync_luring',
        token: 'tok123',
        ...slot,
      }),
    headings: ['Undangan sesi bimbingan', 'Supervision session invitation'],
    lines: ['Halo,', 'Hello,'],
  },
  notifyStudentGroupInviteResponse: {
    call: (m) =>
      m.notifyStudentGroupInviteResponse({
        to: student.to,
        teammateName: 'Sari',
        accepted: true,
        date: slot.date,
      }),
    headings: ['Undangan disetujui', 'Invitation accepted'],
    lines: ['Halo,', 'Hello,'],
  },
  notifyStudentRequestRejected: {
    call: (m) =>
      m.notifyStudentRequestRejected({
        to: student.to,
        studentName: 'Budi',
        reason: null,
      }),
    headings: [
      'Pendaftaran bimbingan belum dapat diproses',
      'Your supervision registration couldn&#39;t be processed',
    ],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentPlagiarismReviewed: {
    call: (m) =>
      m.notifyStudentPlagiarismReviewed({
        to: student.to,
        studentName: 'Budi',
        status: 'Disetujui',
        dosenNotes: null,
      }),
    headings: ['Hasil cek plagiarisme kamu', 'Your plagiarism check result'],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyStudentApprovalLetterReviewed: {
    call: (m) =>
      m.notifyStudentApprovalLetterReviewed({
        to: student.to,
        studentName: 'Budi',
        type: 'proposal',
        status: 'Disetujui',
        reviewNote: null,
      }),
    headings: ['Hasil surat persetujuan kamu', 'Your approval letter result'],
    lines: ['Halo Budi,', 'Hello Budi,'],
  },
  notifyAdminNewApprovalLetter: {
    call: (m) =>
      m.notifyAdminNewApprovalLetter({
        nim: '121450001',
        name: 'Budi',
        type: 'sidang',
        submissionNote: 'Mohon dicek.',
      }),
    headings: [
      'Pengajuan surat persetujuan sidang akhir baru',
      'New final defense approval letter submission',
    ],
    lines: ['Halo,', 'Hello,'],
  },
  notifyAdminNewProgress: {
    call: (m) =>
      m.notifyAdminNewProgress({
        studentName: 'Budi',
        nim: '121450001',
        date: slot.date,
        notes: 'Selesai bab 2.',
      }),
    headings: ['Riwayat bimbingan baru', 'New Supervision History entry'],
    lines: ['Halo,', 'Hello,'],
  },
  notifyAdminProgressPendingReview: {
    call: (m) =>
      m.notifyAdminProgressPendingReview({
        entries: [
          {
            studentName: 'Budi',
            nim: '121450001',
            date: slot.date,
            notes: null,
          },
        ],
      }),
    headings: [
      'Riwayat bimbingan menunggu catatan',
      'Supervision History entries waiting for notes',
    ],
    lines: ['Halo,', 'Hello,'],
  },
  notifyAdminRevisionRequest: {
    call: (m) =>
      m.notifyAdminRevisionRequest({
        studentName: 'Budi',
        nim: '121450001',
        date: slot.date,
        reason: 'Salah tanggal.',
      }),
    headings: [
      'Permintaan revisi riwayat',
      'Supervision History revision request',
    ],
    lines: ['Halo,', 'Hello,'],
  },
  notifyAdminSeatModeChanged: {
    call: (m) =>
      m.notifyAdminSeatModeChanged({
        studentName: 'Budi',
        nim: '121450001',
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        fromMode: 'sync_luring',
        toMode: 'async',
        remaining: { luring: 1, async: 0 },
      }),
    headings: [
      'Mahasiswa mengganti mode bimbingan',
      'A student switched supervision mode',
    ],
    lines: ['Halo,', 'Hello,'],
  },
  notifyAdminMissingQuota: {
    call: (m) =>
      m.notifyAdminMissingQuota({
        date: slot.date,
        activities: [
          { title: 'Bimbingan', startTime: '09:00', endTime: '10:00' },
        ],
      }),
    headings: ['Kuota bimbingan belum diatur', 'Supervision quota not set'],
    lines: ['Halo,', 'Hello,'],
  },
  notifyAdminNewRegistrationRequest: {
    call: (m) =>
      m.notifyAdminNewRegistrationRequest({
        nim: '121450001',
        name: 'Budi',
        email: student.to,
        thesisTitle: 'Sistem Rekomendasi',
      }),
    headings: [
      'Permintaan pendaftaran bimbingan baru',
      'New supervision registration request',
    ],
    lines: ['Halo,', 'Hello,'],
  },
  notifyAdminNewPlagiarismCheck: {
    call: (m) =>
      m.notifyAdminNewPlagiarismCheck({
        nim: '121450001',
        name: 'Budi',
        email: student.to,
        driveFolderLink: 'https://drive.google.com/drive/folders/abc',
        examDate: '2026-10-01',
      }),
    headings: [
      'Pengajuan cek plagiarisme baru',
      'New plagiarism check submission',
    ],
    lines: ['Halo,', 'Hello,'],
  },
};

const RESET_ROWS: {
  [K in keyof PasswordResetMailer]: Row<PasswordResetMailer>;
} = {
  sendResetLink: {
    call: (m) =>
      m.sendResetLink('admin@example.test', 'https://app.example.test/reset/x'),
    headings: ['Atur ulang password', 'Reset your password'],
    lines: [
      'Jika Anda tidak meminta ini, abaikan email ini; password Anda tidak berubah.',
      "If you didn't ask for this, ignore this e-mail; your password stays the same.",
    ],
  },
};

const ACCOUNT_ROWS: {
  [K in keyof UserAccountMailer]: Row<UserAccountMailer>;
} = {
  sendVerificationCode: {
    call: (m) =>
      m.sendVerificationCode('budi@student.itera.ac.id', '123456', 'login'),
    headings: ['Kode masuk Anda', 'Your sign-in code'],
    lines: [
      'Jangan bagikan kode ini kepada siapa pun. Jika Anda tidak sedang melakukan ini, abaikan email ini.',
      "Never share this code with anyone. If you aren't doing this, ignore this e-mail.",
    ],
  },
  sendSecurityAlert: {
    call: (m) =>
      m.sendSecurityAlert(
        student.to,
        buildSecurityAlert({
          audience: 'student',
          kind: 'passkey_added',
          time: new Date('2026-11-02T03:00:00Z'),
          userAgent: null,
          ipAddress: null,
        }),
      ),
    headings: ['Passkey ditambahkan', 'Passkey added'],
    lines: [
      'Jika ini bukan kamu, buka Pengaturan › Sesi Login Aktif, keluarkan perangkat lain, lalu hubungi dosen pembimbing.',
      "If this wasn't you, open Settings › Active Sessions, sign out other devices, then contact your supervisor.",
    ],
  },
  notifyAdminAccountDeletionRequest: {
    call: (m) =>
      m.notifyAdminAccountDeletionRequest({
        name: 'Budi',
        nim: '121450001',
        email: student.to,
        reason: 'Sudah lulus.',
      }),
    headings: ['Permintaan hapus akun', 'Account deletion request'],
    lines: ['Halo,', 'Hello,'],
  },
};

describe('every mailer sends the one bilingual template', () => {
  const sent: Sent[] = [];
  const sendMail = jest.fn((message: Sent) => {
    sent.push(message);
    return Promise.resolve({});
  });
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    sent.length = 0;
    sendMail.mockClear();
    jest
      .spyOn(nodemailer, 'createTransport')
      .mockReturnValue({ sendMail } as never);
    for (const [name, value] of Object.entries(SMTP_ENV)) {
      saved[name] = process.env[name];
      process.env[name] = value;
    }
  });

  afterEach(() => {
    jest.restoreAllMocks();
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  const groups = [
    {
      name: 'ThesisNotificationMailer',
      make: () => new ThesisNotificationMailer(),
      prototype: ThesisNotificationMailer.prototype,
      privateHelpers: ['transporter', 'sendStudentEmail', 'sendAdminEmail'],
      rows: THESIS_ROWS as Record<string, Row<unknown>>,
    },
    {
      name: 'PasswordResetMailer',
      make: () => new PasswordResetMailer(),
      prototype: PasswordResetMailer.prototype,
      privateHelpers: [],
      rows: RESET_ROWS as Record<string, Row<unknown>>,
    },
    {
      name: 'UserAccountMailer',
      make: () => new UserAccountMailer(),
      prototype: UserAccountMailer.prototype,
      privateHelpers: ['transporter'],
      rows: ACCOUNT_ROWS as Record<string, Row<unknown>>,
    },
  ];

  for (const group of groups) {
    describe(group.name, () => {
      it('has a table row for every public method (and none for a removed one)', () => {
        expect(Object.keys(group.rows).sort()).toEqual(
          publicMethods(group.prototype, group.privateHelpers),
        );
      });

      for (const [method, row] of Object.entries(group.rows)) {
        it(`${method} sends exactly one email in the template, Indonesian first with its English twin`, async () => {
          await row.call(group.make());

          expect(sendMail).toHaveBeenCalledTimes(1);
          const { html, text, subject } = sent[0];
          expect(html).toContain('Teknik Informatika');
          expect(html).toContain('Institut Teknologi Sumatera');
          expect(html).toContain(escapeHtml(row.headings[0]));
          expect(html).toContain(row.headings[1]);
          const lines = text.split('\n');
          const idIndex = lines.indexOf(row.lines[0]);
          const enIndex = lines.indexOf(row.lines[1]);
          expect(idIndex).toBeGreaterThanOrEqual(0);
          expect(enIndex).toBe(idIndex + 1);
          // One email per event, subject in Indonesian only (no " / " twin).
          expect(subject).not.toMatch(/ \/ /);
        });
      }
    });
  }

  describe('sendVerificationCode', () => {
    const purposes = [
      {
        purpose: 'login',
        id: 'Kode masuk Anda',
        en: 'Your sign-in code',
      },
      {
        purpose: 'step_up',
        id: 'Kode verifikasi',
        en: 'Your verification code',
      },
      {
        purpose: 'passphrase_reset',
        id: 'Kode reset passphrase',
        en: 'Your passphrase reset code',
      },
    ] as const;

    for (const { purpose, id, en } of purposes) {
      it(`${purpose}: code box, both headings, validity and the "never share" callout in both languages`, async () => {
        await new UserAccountMailer().sendVerificationCode(
          'budi@student.itera.ac.id',
          '482913',
          purpose,
        );

        expect(sendMail).toHaveBeenCalledTimes(1);
        const { html, text, subject } = sent[0];
        expect(subject).toContain('482913');
        expect(html).toContain('482913');
        expect(html).toContain(id);
        expect(html).toContain(en);
        expect(text).toContain('482913');
        expect(text).toContain(
          'Jangan bagikan kode ini kepada siapa pun. Jika Anda tidak sedang melakukan ini, abaikan email ini.',
        );
        expect(text).toContain(
          "Never share this code with anyone. If you aren't doing this, ignore this e-mail.",
        );
        expect(text).toContain('Kode berlaku 10 menit');
        expect(text).toContain('valid for 10 minutes');
      });
    }

    it('passphrase_reset says the code resets the account passphrase, in both languages', async () => {
      await new UserAccountMailer().sendVerificationCode(
        'budi@student.itera.ac.id',
        '482913',
        'passphrase_reset',
      );
      expect(sent[0].text).toMatch(/mengatur ulang passphrase/i);
      expect(sent[0].text).toMatch(/resets the passphrase of your/i);
    });

    it('the admin audience names the admin panel', async () => {
      await new UserAccountMailer().sendVerificationCode(
        'admin@example.test',
        '482913',
        'login',
        'admin',
      );
      expect(sent[0].text).toContain('panel admin');
      expect(sent[0].text).toContain('the admin panel');
    });
  });

  describe('data never lands in the HTML as markup', () => {
    it('escapes a hostile name and note in an admin email, and does not turn them into links or bold', async () => {
      await new ThesisNotificationMailer().notifyAdminNewApprovalLetter({
        nim: '1',
        name: '<img src=x onerror=alert(1)>',
        type: 'proposal',
        submissionNote: '[klik](https://evil.example) **tebal**',
      });
      const { html } = sent[0];
      expect(html).not.toContain('<img src=x');
      expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
      expect(html).not.toContain('href="https://evil.example"');
      expect(html).not.toContain('<strong>tebal</strong>');
    });

    it('lists every pending entry with its name, NIM, date and note, escaped', async () => {
      await new ThesisNotificationMailer().notifyAdminProgressPendingReview({
        entries: [
          { studentName: 'A <b>', nim: '1', date: '2026-01-01', notes: 'x&y' },
          { studentName: 'B', nim: '2', date: '2026-01-02', notes: null },
        ],
      });
      const { html, text } = sent[0];
      expect(html).toContain('A &lt;b&gt;');
      expect(html).toContain('x&amp;y');
      expect(text).toContain('A <b> (1)');
      expect(text).toContain('2026-01-02');
      expect(text).toContain('B (2)');
    });
  });

  describe('admin emails keep the information they always carried', () => {
    it('plagiarism check: name, NIM, email, exam date, Drive link and the panel link', async () => {
      await new ThesisNotificationMailer().notifyAdminNewPlagiarismCheck({
        nim: '121450001',
        name: 'Budi',
        email: 'budi@student.itera.ac.id',
        driveFolderLink: 'https://drive.google.com/drive/folders/abc',
        examDate: '2026-10-01',
      });
      const { html, text } = sent[0];
      for (const piece of [
        'Budi',
        '121450001',
        'budi@student.itera.ac.id',
        '2026-10-01',
        'https://drive.google.com/drive/folders/abc',
        'https://app.example.test/admin-ifa/bimbingan/plagiarisme',
      ]) {
        expect(text).toContain(piece);
        expect(html).toContain(piece);
      }
    });

    it('missing quota: the date, every activity with its times and the quota link', async () => {
      await new ThesisNotificationMailer().notifyAdminMissingQuota({
        date: '2026-09-16',
        activities: [
          { title: 'Bimbingan A', startTime: '09:00', endTime: '10:00' },
          { title: 'Bimbingan B', startTime: '13:00', endTime: '14:00' },
        ],
      });
      const { text, html } = sent[0];
      for (const piece of [
        '2026-09-16',
        'Bimbingan A',
        '09:00-10:00',
        'Bimbingan B',
        '13:00-14:00',
        'https://app.example.test/admin-ifa/schedule?category=Bimbingan',
      ]) {
        expect(text).toContain(piece);
        expect(html).toContain(escapeHtml(piece));
      }
    });

    it('seat mode switch: name, NIM, date, time, both modes and the seats left', async () => {
      await new ThesisNotificationMailer().notifyAdminSeatModeChanged({
        studentName: 'Budi <b>',
        nim: '121450001',
        date: '2026-09-16',
        startTime: '09:00',
        endTime: '10:00',
        fromMode: 'async',
        toMode: 'sync_luring',
        remaining: { luring: 2, async: 0 },
      });
      const { text, html } = sent[0];
      for (const piece of [
        'Budi <b>',
        '121450001',
        '09:00-10:00',
        'Dari / From: Asynchronous',
        'Ke / To: Sync Luring (In-person Sync)',
        'Sisa kursi Sync Luring / In-person Sync seats left: 2',
        'Sisa kursi Async / Async seats left: 0',
        'https://app.example.test/admin-ifa/schedule?category=Bimbingan',
      ]) {
        expect(text).toContain(piece);
      }
      expect(html).toContain('Budi &lt;b&gt;');
      expect(html).not.toContain('Budi <b>');
    });

    it('seat mode switch: an unlimited quota shows as such, not as a number', async () => {
      await new ThesisNotificationMailer().notifyAdminSeatModeChanged({
        studentName: 'Budi',
        nim: '1',
        date: '2026-09-16',
        startTime: '09:00',
        endTime: '10:00',
        fromMode: 'sync_luring',
        toMode: 'async',
        remaining: { luring: 0, async: null },
      });
      expect(sent[0].text).toContain(
        'Sisa kursi Async / Async seats left: tidak dibatasi (no limit)',
      );
    });

    it('does nothing when ADMIN_EMAIL is not set', async () => {
      delete process.env.ADMIN_EMAIL;
      await new ThesisNotificationMailer().notifyAdminNewProgress({
        studentName: 'Budi',
        nim: '1',
        date: '2026-01-01',
        notes: null,
      });
      expect(sendMail).not.toHaveBeenCalled();
    });
  });

  describe('the student locale no longer picks the email language', () => {
    it('sends one email for an English-locale student, with both languages in it', async () => {
      await new ThesisNotificationMailer().notifyStudentReviewed({
        to: 'budi@student.itera.ac.id',
        studentName: 'Budi',
        date: '2026-09-16',
        status: 'Disetujui',
        dosenNotes: null,
        locale: 'en',
      });
      expect(sendMail).toHaveBeenCalledTimes(1);
      expect(sent[0].subject).toBe('Catatan dosen untuk bimbingan 2026-09-16');
      expect(sent[0].text).toContain('Halo Budi,');
      expect(sent[0].text).toContain('Hello Budi,');
    });

    it('a seat mode switch tells the student both modes and the room', async () => {
      await new ThesisNotificationMailer().notifyStudentSeatModeChanged({
        to: 'budi@student.itera.ac.id',
        studentName: 'Budi',
        locale: 'en',
        date: '2026-09-16',
        startTime: '09:00',
        endTime: '10:00',
        fromMode: 'async',
        toMode: 'sync_luring',
        location: 'Ruang 3',
      });
      expect(sendMail).toHaveBeenCalledTimes(1);
      const { text } = sent[0];
      expect(text).toContain('Asynchronous');
      expect(text).toContain('Sync Luring');
      expect(text).toContain('In-person Sync');
      expect(text).toContain('Ruang 3');
      expect(text).toContain(
        'https://app.example.test/dashboard-mahasiswa/jadwal',
      );
    });

    it('an extra booking in a hybrid Async seat shows the mode and the async note, no room', async () => {
      await new ThesisNotificationMailer().notifyStudentExtraBooking({
        to: 'budi@student.itera.ac.id',
        studentName: 'Budi',
        date: '2026-09-16',
        startTime: '09:00',
        endTime: '10:00',
        location: 'Ruang 3',
        bimbinganMode: 'async',
        until: new Date('2026-09-17T09:00:00Z'),
      });
      const { text } = sent[0];
      expect(text).toContain('Asynchronous');
      expect(text).toContain('Pastikan sudah melalui bimbingan luring');
      expect(text).not.toContain('Ruang 3');
    });

    it('an extra booking in a hybrid Sync Luring seat shows the mode and the room', async () => {
      await new ThesisNotificationMailer().notifyStudentExtraBooking({
        to: 'budi@student.itera.ac.id',
        studentName: 'Budi',
        date: '2026-09-16',
        startTime: '09:00',
        endTime: '10:00',
        location: 'Ruang 3',
        bimbinganMode: 'sync_luring',
        until: new Date('2026-09-17T09:00:00Z'),
      });
      const { text } = sent[0];
      expect(text).toContain('In-person Sync');
      expect(text).toContain('Ruang 3');
      expect(text).not.toContain('Pastikan sudah melalui bimbingan luring');
    });

    it('a group invite to an Async host seat names the mode, adds the async note and leaves the room out', async () => {
      await new ThesisNotificationMailer().notifyStudentGroupInvite({
        to: 'budi@student.itera.ac.id',
        inviterName: 'Sari',
        date: '2026-09-16',
        startTime: '09:00',
        endTime: '10:00',
        location: 'Ruang 3',
        bimbinganMode: 'async',
        token: 'tok123',
      });
      const { text } = sent[0];
      expect(text).toContain('Asynchronous');
      expect(text).toContain('Pastikan sudah melalui bimbingan luring');
      expect(text).not.toContain('Ruang 3');
    });

    it('a group invite to a Sync Luring host seat names the mode and keeps the room', async () => {
      await new ThesisNotificationMailer().notifyStudentGroupInvite({
        to: 'budi@student.itera.ac.id',
        inviterName: 'Sari',
        date: '2026-09-16',
        startTime: '09:00',
        endTime: '10:00',
        location: 'Ruang 3',
        bimbinganMode: 'sync_luring',
        token: 'tok123',
      });
      const { text } = sent[0];
      expect(text).toContain('In-person Sync');
      expect(text).toContain('Ruang 3');
      expect(text).not.toContain('Pastikan sudah melalui bimbingan luring');
    });

    it('a hybrid slot shows both quotas in each language, a plain slot just one', async () => {
      await new ThesisNotificationMailer().notifyStudentsScheduleAvailable({
        recipients: [{ email: 'a@student.itera.ac.id', locale: 'id' }],
        activities: [
          {
            title: 'Bimbingan Hybrid',
            date: '2026-09-16',
            startTime: '09:00',
            endTime: '10:00',
            location: null,
            quota: 6,
            asyncQuota: 4,
          },
          {
            title: 'Bimbingan Biasa',
            date: '2026-09-17',
            startTime: '09:00',
            endTime: '10:00',
            location: null,
            quota: 3,
            asyncQuota: null,
          },
        ],
      });
      const { text } = sent[0];
      expect(text).toContain('kuota Luring 6 · Async 4');
      expect(text).toContain('quota 6 in person · 4 async');
      expect(text).toContain('kuota 3');
      expect(text).toContain('quota 3');
      expect(text).not.toContain('Luring 3');
    });

    it('batches schedule announcements for all recipients together, whatever their locale', async () => {
      await new ThesisNotificationMailer().notifyStudentsScheduleAvailable({
        recipients: [
          { email: 'a@student.itera.ac.id', locale: 'id' },
          { email: 'b@student.itera.ac.id', locale: 'en' },
        ],
        activities: [
          {
            title: 'Bimbingan',
            date: '2026-09-16',
            startTime: '09:00',
            endTime: '10:00',
            location: null,
            quota: 3,
            asyncQuota: null,
          },
        ],
      });
      expect(sendMail).toHaveBeenCalledTimes(1);
      const mail = sendMail.mock.calls[0][0] as unknown as {
        to: string;
        bcc: string[];
      };
      expect(mail.to).toBe(SMTP_ENV.SMTP_FROM);
      expect(mail.bcc).toEqual([
        'a@student.itera.ac.id',
        'b@student.itera.ac.id',
      ]);
    });
  });
});
