import { type Locale, formatDayLabel } from '../common/i18n';
import { BIMBINGAN_MODE_LABEL } from './student-email-copy';
import type { EmailSpec } from './student-email';

type Url = string | null;

/**
 * Admin-facing notifications, in both languages (same shape as `studentEmailCopy`). Everything a student or a lecturer typed
 * (names, notes, titles, links) goes into the details rows, which are escaped as plain text; the paragraphs only ever carry
 * fixed wording, so a hostile name cannot turn into markup or a link. Where a row's label is itself data (a list of
 * students), its English label is left empty so the name is not shown twice.
 */
const pick = <T>(locale: Locale, id: T, en: T): T =>
  locale === 'en' ? en : id;

/** A row label that is itself data: shown once (Indonesian side), the English twin stays empty so it is not repeated. */
const dataLabel = (locale: Locale, label: string) =>
  locale === 'en' ? '' : label;

/** A Drive link is also offered as a clickable link when it is a plain http(s) address the mini-markdown can carry. */
const SAFE_LINK = /^https?:\/\/[^\s)*]+$/;

const GREETING = (locale: Locale) => pick(locale, 'Halo,', 'Hello,');

export const adminEmailCopy = {
  perwalianRequest(
    locale: Locale,
    p: { nim: string; email: string; angkatan: number; sks: number | null },
  ): EmailSpec {
    return {
      subject: pick(
        locale,
        `Pengajuan mahasiswa wali baru: ${p.nim}`,
        `New advisee request: ${p.nim}`,
      ),
      heading: pick(
        locale,
        'Pengajuan mahasiswa wali baru',
        'New advisee request',
      ),
      greeting: GREETING(locale),
      paragraphs: [
        pick(
          locale,
          'Seorang mahasiswa mengajukan diri sebagai mahasiswa wali.',
          'A student asked to become your advisee.',
        ),
      ],
      details: [
        ['Email', p.email],
        ['NIM', p.nim],
        [pick(locale, 'Angkatan', 'Cohort'), String(p.angkatan)],
        [
          'SKS',
          p.sks === null
            ? pick(locale, 'belum diisi', 'not filled in')
            : String(p.sks),
        ],
      ],
      closing: [
        pick(
          locale,
          'Buka panel admin (menu Perwalian) untuk menyetujui atau menolak.',
          'Open the admin panel (Perwalian menu) to approve or decline.',
        ),
      ],
    };
  },

  newApprovalLetter(
    locale: Locale,
    p: {
      nim: string;
      name: string;
      type: 'proposal' | 'sidang';
      submissionNote: string | null;
      url: Url;
    },
  ): EmailSpec {
    const letter =
      p.type === 'proposal'
        ? pick(
            locale,
            'surat persetujuan seminar proposal',
            'proposal seminar approval letter',
          )
        : pick(
            locale,
            'surat persetujuan sidang akhir',
            'final defense approval letter',
          );
    return {
      subject: pick(
        locale,
        `Pengajuan ${letter} baru: ${p.name}`,
        `New ${letter} submission: ${p.name}`,
      ),
      heading: pick(
        locale,
        `Pengajuan ${letter} baru`,
        `New ${letter} submission`,
      ),
      greeting: GREETING(locale),
      paragraphs: [
        pick(
          locale,
          `Seorang mahasiswa mengajukan ${letter}.`,
          `A student submitted a ${letter}.`,
        ),
      ],
      details: [
        [pick(locale, 'Nama', 'Name'), p.name],
        ['NIM', p.nim],
        ...(p.submissionNote
          ? [
              [
                pick(locale, 'Catatan mahasiswa', 'Student note'),
                p.submissionNote,
              ] as [string, string],
            ]
          : []),
      ],
      closing: [
        pick(
          locale,
          'Buka panel admin untuk meninjau dan memvalidasi.',
          'Open the admin panel to review and validate.',
        ),
      ],
      cta: p.url
        ? {
            label: pick(locale, 'Tinjau Pengajuan', 'Review submission'),
            url: p.url,
          }
        : undefined,
      textLink: p.url
        ? pick(locale, `Tinjau di sini: ${p.url}`, `Review it here: ${p.url}`)
        : undefined,
    };
  },

  newProgress(
    locale: Locale,
    p: { studentName: string; nim: string; date: string; notes: string | null },
  ): EmailSpec {
    return {
      subject: pick(
        locale,
        `Riwayat bimbingan baru dari ${p.studentName}`,
        `New Supervision History entry from ${p.studentName}`,
      ),
      heading: pick(
        locale,
        'Riwayat bimbingan baru',
        'New Supervision History entry',
      ),
      greeting: GREETING(locale),
      paragraphs: [
        pick(
          locale,
          'Seorang mahasiswa baru saja mencatat progress bimbingan.',
          'A student just recorded supervision progress.',
        ),
      ],
      details: [
        [pick(locale, 'Mahasiswa', 'Student'), p.studentName],
        ['NIM', p.nim],
        [pick(locale, 'Tanggal', 'Date'), p.date],
        ...(p.notes
          ? [
              [pick(locale, 'Catatan mahasiswa', 'Student note'), p.notes] as [
                string,
                string,
              ],
            ]
          : []),
      ],
      closing: [
        pick(
          locale,
          'Buka panel admin untuk meninjau dan memberi catatan.',
          'Open the admin panel to review it and leave a note.',
        ),
      ],
    };
  },

  progressPendingReview(
    locale: Locale,
    p: {
      entries: {
        studentName: string;
        nim: string;
        date: string;
        notes: string | null;
      }[];
      url: Url;
    },
  ): EmailSpec {
    return {
      subject: pick(
        locale,
        `${p.entries.length} riwayat bimbingan menunggu catatan lebih dari 24 jam`,
        `${p.entries.length} Supervision History entries waiting for notes for over 24 hours`,
      ),
      heading: pick(
        locale,
        'Riwayat bimbingan menunggu catatan',
        'Supervision History entries waiting for notes',
      ),
      greeting: GREETING(locale),
      paragraphs: [
        pick(
          locale,
          'Riwayat bimbingan berikut sudah diisi mahasiswa lebih dari 24 jam lalu dan belum diberi catatan (nama, NIM, lalu tanggal dan catatan mahasiswa):',
          'The Supervision History entries below were filled in by the student over 24 hours ago and have no note yet (name, student ID, then date and the student’s note):',
        ),
      ],
      details: p.entries.map((entry) => [
        dataLabel(locale, `${entry.studentName} (${entry.nim})`),
        `${entry.date}${entry.notes ? ` — “${entry.notes}”` : ''}`,
      ]),
      closing: [
        pick(
          locale,
          'Buka panel admin untuk meninjau dan memberi catatan.',
          'Open the admin panel to review them and leave notes.',
        ),
      ],
      cta: p.url
        ? {
            label: pick(
              locale,
              'Tinjau di Panel Admin',
              'Review in the admin panel',
            ),
            url: p.url,
          }
        : undefined,
      textLink: p.url
        ? pick(locale, `Tinjau di sini: ${p.url}`, `Review them here: ${p.url}`)
        : undefined,
    };
  },

  revisionRequest(
    locale: Locale,
    p: { studentName: string; nim: string; date: string; reason: string },
  ): EmailSpec {
    return {
      subject: pick(
        locale,
        `Permintaan revisi riwayat dari ${p.studentName}`,
        `Supervision History revision request from ${p.studentName}`,
      ),
      heading: pick(
        locale,
        'Permintaan revisi riwayat',
        'Supervision History revision request',
      ),
      greeting: GREETING(locale),
      paragraphs: [
        pick(
          locale,
          'Seorang mahasiswa meminta revisi untuk riwayat bimbingannya.',
          'A student asked to revise a Supervision History entry.',
        ),
      ],
      details: [
        [pick(locale, 'Mahasiswa', 'Student'), p.studentName],
        ['NIM', p.nim],
        [pick(locale, 'Tanggal riwayat', 'Entry date'), p.date],
        [pick(locale, 'Alasan', 'Reason'), p.reason],
      ],
      closing: [
        pick(
          locale,
          'Buka panel admin untuk menyetujui atau menolak.',
          'Open the admin panel to approve or decline.',
        ),
      ],
    };
  },

  /** A student moved their hybrid booking between Sync Luring and Async.
   * `remaining` is the free seats per mode after the switch (null: no
   * quota set). */
  seatModeChanged(
    locale: Locale,
    p: {
      studentName: string;
      nim: string;
      date: string;
      startTime: string;
      endTime: string;
      fromMode: string;
      toMode: string;
      remaining: { luring: number | null; async: number | null };
      url: Url;
    },
  ): EmailSpec {
    const mode = (value: string) =>
      BIMBINGAN_MODE_LABEL[value]?.[locale] ?? value;
    const left = (value: number | null) =>
      value === null
        ? pick(locale, 'tidak dibatasi', 'no limit')
        : String(value);
    return {
      subject: pick(
        locale,
        `Mode bimbingan diganti: ${p.studentName}`,
        `Supervision mode switched: ${p.studentName}`,
      ),
      heading: pick(
        locale,
        'Mahasiswa mengganti mode bimbingan',
        'A student switched supervision mode',
      ),
      greeting: GREETING(locale),
      paragraphs: [
        pick(
          locale,
          'Seorang mahasiswa mengganti mode bimbingannya pada sesi Hybrid.',
          'A student switched their seat in a Hybrid supervision session.',
        ),
      ],
      details: [
        [pick(locale, 'Mahasiswa', 'Student'), p.studentName],
        ['NIM', p.nim],
        [pick(locale, 'Hari/Tanggal', 'Date'), formatDayLabel(p.date, locale)],
        [pick(locale, 'Waktu', 'Time'), `${p.startTime}-${p.endTime}`],
        [pick(locale, 'Dari', 'From'), mode(p.fromMode)],
        [pick(locale, 'Ke', 'To'), mode(p.toMode)],
        [
          pick(locale, 'Sisa kursi Sync Luring', 'In-person Sync seats left'),
          left(p.remaining.luring),
        ],
        [
          pick(locale, 'Sisa kursi Async', 'Async seats left'),
          left(p.remaining.async),
        ],
      ],
      closing: [
        pick(
          locale,
          'Tidak perlu tindakan apa pun; ini hanya pemberitahuan.',
          'No action is needed; this is just a notice.',
        ),
      ],
      cta: p.url
        ? {
            label: pick(
              locale,
              'Buka Jadwal Bimbingan',
              'Open Supervision Schedule',
            ),
            url: p.url,
          }
        : undefined,
      textLink: p.url
        ? pick(
            locale,
            `Jadwal bimbingan: ${p.url}`,
            `Supervision schedule: ${p.url}`,
          )
        : undefined,
    };
  },

  missingQuota(
    locale: Locale,
    p: {
      date: string;
      activities: { title: string; startTime: string; endTime: string }[];
      url: Url;
    },
  ): EmailSpec {
    return {
      subject: pick(
        locale,
        `Kuota bimbingan belum diatur untuk ${p.date} (H-2)`,
        `Supervision quota not set for ${p.date} (2 days left)`,
      ),
      heading: pick(
        locale,
        'Kuota bimbingan belum diatur',
        'Supervision quota not set',
      ),
      greeting: GREETING(locale),
      paragraphs: [
        pick(
          locale,
          'Jadwal bimbingan pada tanggal di bawah (2 hari lagi) masih belum ada kuota:',
          'The supervision slots on the date below (2 days away) still have no quota:',
        ),
      ],
      details: [
        [pick(locale, 'Tanggal', 'Date'), p.date],
        ...p.activities.map(
          (activity) =>
            [
              dataLabel(locale, activity.title),
              `${activity.startTime}-${activity.endTime}`,
            ] as [string, string],
        ),
      ],
      closing: [
        pick(
          locale,
          'Mahasiswa belum bisa mendaftar sampai kuota diatur. Segera atur kuotanya.',
          'Students cannot sign up until the quota is set. Please set it soon.',
        ),
      ],
      cta: p.url
        ? {
            label: pick(
              locale,
              'Atur Kuota Bimbingan',
              'Set the supervision quota',
            ),
            url: p.url,
          }
        : undefined,
      textLink: p.url
        ? pick(locale, `Atur di sini: ${p.url}`, `Set it here: ${p.url}`)
        : undefined,
    };
  },

  newRegistrationRequest(
    locale: Locale,
    p: {
      nim: string;
      name: string;
      email: string;
      thesisTitle: string;
      url: Url;
    },
  ): EmailSpec {
    return {
      subject: pick(
        locale,
        `Permintaan pendaftaran bimbingan baru: ${p.name}`,
        `New supervision registration request: ${p.name}`,
      ),
      heading: pick(
        locale,
        'Permintaan pendaftaran bimbingan baru',
        'New supervision registration request',
      ),
      greeting: GREETING(locale),
      paragraphs: [
        pick(
          locale,
          'Seorang mahasiswa mengajukan pendaftaran sebagai mahasiswa bimbingan.',
          'A student asked to register as one of your supervisees.',
        ),
      ],
      details: [
        [pick(locale, 'Nama', 'Name'), p.name],
        ['NIM', p.nim],
        ['Email', p.email],
        [pick(locale, 'Judul TA', 'Thesis title'), p.thesisTitle],
      ],
      closing: [
        pick(
          locale,
          'Buka panel admin untuk menyetujui atau menolak permintaan ini.',
          'Open the admin panel to approve or decline this request.',
        ),
      ],
      cta: p.url
        ? {
            label: pick(locale, 'Tinjau Permintaan', 'Review request'),
            url: p.url,
          }
        : undefined,
      textLink: p.url
        ? pick(locale, `Tinjau di sini: ${p.url}`, `Review it here: ${p.url}`)
        : undefined,
    };
  },

  newPlagiarismCheck(
    locale: Locale,
    p: {
      nim: string;
      name: string;
      email: string;
      driveFolderLink: string;
      examDate: string;
      url: Url;
    },
  ): EmailSpec {
    return {
      subject: pick(
        locale,
        `Pengajuan cek plagiarisme baru: ${p.name}`,
        `New plagiarism check submission: ${p.name}`,
      ),
      heading: pick(
        locale,
        'Pengajuan cek plagiarisme baru',
        'New plagiarism check submission',
      ),
      greeting: GREETING(locale),
      paragraphs: [
        pick(
          locale,
          'Seorang mahasiswa mengajukan cek plagiarisme untuk sidang akhir.',
          'A student submitted a plagiarism check for the final defense.',
        ),
        ...(SAFE_LINK.test(p.driveFolderLink)
          ? [
              pick(
                locale,
                `[Buka folder Drive](${p.driveFolderLink})`,
                `[Open the Drive folder](${p.driveFolderLink})`,
              ),
            ]
          : []),
      ],
      details: [
        [pick(locale, 'Nama', 'Name'), p.name],
        ['NIM', p.nim],
        ['Email', p.email],
        [
          pick(locale, 'Tanggal sidang akhir', 'Final defense date'),
          p.examDate,
        ],
        [pick(locale, 'Folder Drive', 'Drive folder'), p.driveFolderLink],
      ],
      closing: [
        pick(
          locale,
          'Buka panel admin untuk meninjau dokumen BAP dan menandai hasil cek.',
          'Open the admin panel to review the BAP document and mark the result.',
        ),
      ],
      cta: p.url
        ? {
            label: pick(locale, 'Tinjau Pengajuan', 'Review submission'),
            url: p.url,
          }
        : undefined,
      textLink: p.url
        ? pick(locale, `Tinjau di sini: ${p.url}`, `Review it here: ${p.url}`)
        : undefined,
    };
  },

  accountDeletionRequest(
    locale: Locale,
    p: { name: string; nim: string; email: string; reason: string | null },
  ): EmailSpec {
    return {
      subject: pick(
        locale,
        `Permintaan hapus akun: ${p.name}`,
        `Account deletion request: ${p.name}`,
      ),
      heading: pick(
        locale,
        'Permintaan hapus akun',
        'Account deletion request',
      ),
      greeting: GREETING(locale),
      paragraphs: [
        pick(
          locale,
          'Seorang mahasiswa meminta penghapusan akun.',
          'A student asked for their account to be deleted.',
        ),
      ],
      details: [
        [pick(locale, 'Nama', 'Name'), p.name],
        ['NIM', p.nim],
        ['Email', p.email],
        [
          pick(locale, 'Alasan', 'Reason'),
          p.reason ??
            pick(locale, 'Tanpa alasan tertulis', 'No written reason'),
        ],
      ],
      closing: [
        pick(
          locale,
          'Data bimbingan tidak dihapus otomatis. Tinjau lalu proses permintaan ini.',
          'Supervision data is not deleted automatically. Review this request, then process it.',
        ),
      ],
    };
  },
};
