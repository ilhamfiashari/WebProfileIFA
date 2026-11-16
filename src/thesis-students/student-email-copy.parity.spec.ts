import { LOCALES } from '../common/i18n';
import { adminEmailCopy } from './admin-email-copy';
import { studentEmailCopy } from './student-email-copy';

type Copy = typeof studentEmailCopy;
type ParamsTable = {
  [K in keyof Copy]: Parameters<Copy[K]>[1][];
};

const URL_A = 'https://ilhamfirmanashari.my.id/mahasiswa';
const UNTIL = new Date('2026-11-05T10:00:00.000Z');
const slot = {
  name: 'Budi',
  date: '2026-11-03',
  start: '09:00',
  end: '10:00',
};

/**
 * Representative params for every builder. Each entry has a "full" variant
 * (every optional field present) and a "bare" one (every optional field
 * empty), because the optional fields are what switch details/cta on and off.
 */
const PARAMS: ParamsTable = {
  perwalianDecision: [
    { nim: '121140001', approved: true, reason: null, url: URL_A },
    { nim: '121140001', approved: false, reason: 'Kuota penuh', url: URL_A },
    { nim: '121140001', approved: false, reason: null, url: null },
  ],
  revisionDecided: [
    {
      name: 'Budi',
      date: '2026-11-03',
      approved: true,
      dosenNotes: null,
      url: null,
    },
    {
      name: 'Budi',
      date: '2026-11-03',
      approved: false,
      dosenNotes: 'Perbaiki Bab 3',
      url: URL_A,
    },
  ],
  announcement: [
    {
      name: 'Budi',
      title: 'Libur',
      body: 'Baris satu\nBaris dua',
      urgent: false,
      url: null,
    },
    {
      name: 'Budi',
      title: 'Libur',
      body: 'Baris satu',
      urgent: true,
      url: URL_A,
    },
  ],
  reviewed: [
    {
      name: 'Budi',
      date: '2026-11-03',
      status: 'Disetujui',
      dosenNotes: null,
      url: null,
    },
    {
      name: 'Budi',
      date: '2026-11-03',
      status: 'Perlu Revisi',
      dosenNotes: 'Perbaiki diagram',
      url: URL_A,
    },
  ],
  noActivity: [
    { name: 'Budi', weeks: 2, url: null },
    { name: 'Budi', weeks: 3, url: URL_A },
  ],
  fillReminder: [
    {
      ...slot,
      location: null,
      bimbinganMode: null,
      stage: 'first',
      deadline: UNTIL,
      url: null,
    },
    {
      ...slot,
      location: 'Ruang 101',
      bimbinganMode: 'sync_luring',
      stage: 'second',
      deadline: UNTIL,
      url: URL_A,
    },
    {
      ...slot,
      location: 'https://meet.google.com/abc',
      bimbinganMode: 'sync_daring',
      stage: 'first',
      deadline: UNTIL,
      url: URL_A,
    },
    {
      ...slot,
      location: null,
      bimbinganMode: 'async',
      stage: 'second',
      deadline: UNTIL,
      url: URL_A,
    },
    {
      ...slot,
      location: 'Ruang 101',
      bimbinganMode: 'hybrid',
      stage: 'first',
      deadline: UNTIL,
      url: URL_A,
    },
  ],
  bimbinganBlocked: [
    {
      name: 'Budi',
      date: '2026-11-03',
      kind: 'temporary',
      until: UNTIL,
      url: URL_A,
    },
    {
      name: 'Budi',
      date: '2026-11-03',
      kind: 'permanent',
      until: null,
      url: null,
    },
  ],
  bimbinganUnblocked: [
    { name: 'Budi', url: URL_A },
    { name: 'Budi', url: null },
  ],
  sessionReminder: [
    {
      ...slot,
      location: null,
      bimbinganMode: null,
      nextChapter: null,
      url: null,
    },
    {
      ...slot,
      location: 'Ruang 101',
      bimbinganMode: 'sync_luring',
      nextChapter: 'Bab III - Metodologi',
      url: URL_A,
    },
    {
      ...slot,
      location: 'https://meet.google.com/abc',
      bimbinganMode: 'sync_daring',
      nextChapter: null,
      url: URL_A,
    },
    {
      ...slot,
      location: null,
      bimbinganMode: 'async',
      nextChapter: 'Bab II - Tinjauan Pustaka',
      url: URL_A,
    },
    {
      ...slot,
      location: 'Ruang 101',
      bimbinganMode: 'hybrid',
      nextChapter: null,
      url: URL_A,
    },
  ],
  bookingCancelled: [
    { ...slot, location: null, url: null },
    { ...slot, location: 'Ruang 101', url: URL_A },
  ],
  scheduleAvailable: [
    {
      activities: [
        {
          title: 'Sidang',
          date: '2026-11-10',
          startTime: '08:00',
          endTime: '09:00',
          location: null,
          quota: 1,
          asyncQuota: null,
        },
      ],
      url: null,
    },
    {
      activities: [
        {
          title: 'Sidang',
          date: '2026-11-10',
          startTime: '08:00',
          endTime: '09:00',
          location: 'Ruang 1',
          quota: 3,
          asyncQuota: null,
          fillDeadlineHours: 12,
        },
        {
          title: 'Bimbingan Hybrid',
          date: '2026-11-12',
          startTime: '09:00',
          endTime: '10:00',
          location: 'Ruang 2',
          quota: 6,
          asyncQuota: 4,
        },
        {
          title: 'Seminar',
          date: '2026-11-11',
          startTime: '10:00',
          endTime: '11:00',
          location: null,
          quota: 5,
          asyncQuota: null,
        },
      ],
      url: URL_A,
    },
  ],
  requestApproved: [
    { name: 'Budi', url: URL_A },
    { name: 'Budi', url: null },
  ],
  groupInviteReceived: [
    {
      inviterName: 'Sari',
      date: '2026-11-03',
      startTime: '09:00',
      endTime: '10:00',
      location: null,
      bimbinganMode: null,
      acceptUrl: null,
      declineUrl: null,
    },
    {
      inviterName: 'Sari',
      date: '2026-11-03',
      startTime: '09:00',
      endTime: '10:00',
      location: 'Ruang 101',
      bimbinganMode: null,
      acceptUrl: URL_A,
      declineUrl: URL_A,
    },
    {
      inviterName: 'Sari',
      date: '2026-11-03',
      startTime: '09:00',
      endTime: '10:00',
      location: 'Ruang 101',
      bimbinganMode: 'sync_luring',
      acceptUrl: URL_A,
      declineUrl: URL_A,
    },
    {
      inviterName: 'Sari',
      date: '2026-11-03',
      startTime: '09:00',
      endTime: '10:00',
      location: 'Ruang 101',
      bimbinganMode: 'async',
      acceptUrl: URL_A,
      declineUrl: URL_A,
    },
    {
      inviterName: 'Sari',
      date: '2026-11-03',
      startTime: '09:00',
      endTime: '10:00',
      location: 'Ruang 101',
      bimbinganMode: 'async',
      acceptUrl: null,
      declineUrl: null,
    },
  ],
  groupInviteResponded: [
    { teammateName: 'Sari', accepted: true, date: '2026-11-03', url: URL_A },
    { teammateName: 'Sari', accepted: false, date: '2026-11-03', url: null },
  ],
  requestRejected: [
    { name: 'Budi', reason: null },
    { name: 'Budi', reason: 'Data tidak lengkap' },
  ],
  plagiarismReviewed: [
    { name: 'Budi', status: 'Disetujui', dosenNotes: null, url: null },
    {
      name: 'Budi',
      status: 'Ditolak',
      dosenNotes: 'Similarity tinggi',
      url: URL_A,
    },
  ],
  approvalLetterReviewed: [
    {
      name: 'Budi',
      type: 'proposal',
      status: 'Disetujui',
      reviewNote: null,
      url: null,
    },
    {
      name: 'Budi',
      type: 'sidang',
      status: 'Ditolak',
      reviewNote: 'Tanda tangan kurang',
      url: URL_A,
    },
  ],
  extraBooking: [
    { ...slot, location: null, bimbinganMode: null, until: UNTIL, url: null },
    {
      ...slot,
      location: 'Ruang 101',
      bimbinganMode: null,
      until: UNTIL,
      url: URL_A,
    },
    {
      ...slot,
      location: 'Ruang 101',
      bimbinganMode: 'sync_luring',
      until: UNTIL,
      url: URL_A,
    },
    {
      ...slot,
      location: 'Ruang 101',
      bimbinganMode: 'async',
      until: UNTIL,
      url: URL_A,
    },
    // An attendance recorded after the session had ended.
    {
      ...slot,
      location: 'Ruang 101',
      bimbinganMode: 'sync_luring',
      until: UNTIL,
      url: URL_A,
      past: true,
    },
  ],
  progressReopened: [
    { name: 'Budi', date: '2026-11-03', until: UNTIL, url: URL_A },
    { name: 'Budi', date: '2026-11-03', until: UNTIL, url: null },
  ],
  seatModeChanged: [
    {
      ...slot,
      location: 'Ruang 101',
      fromMode: 'async',
      toMode: 'sync_luring',
      url: URL_A,
    },
    {
      ...slot,
      location: 'Ruang 101',
      fromMode: 'sync_luring',
      toMode: 'async',
      url: null,
    },
    {
      ...slot,
      location: null,
      fromMode: 'async',
      toMode: 'sync_luring',
      url: null,
    },
  ],
  lateFillGranted: [
    { ...slot, until: UNTIL, note: null, url: null },
    { ...slot, until: UNTIL, note: 'Sakit', url: URL_A },
  ],
};

describe('studentEmailCopy parity between Indonesian and English', () => {
  it('has a params entry for every builder, and none for a removed one', () => {
    expect(Object.keys(PARAMS).sort()).toEqual(
      Object.keys(studentEmailCopy).sort(),
    );
  });

  it('covers both locales', () => {
    expect([...LOCALES]).toEqual(['id', 'en']);
  });

  for (const key of Object.keys(studentEmailCopy) as (keyof Copy)[]) {
    describe(key, () => {
      const variants = (PARAMS[key] ?? []) as unknown[];

      it('has at least one params variant', () => {
        expect(variants.length).toBeGreaterThan(0);
      });

      variants.forEach((params, index) => {
        it(`variant ${index} has the same structure in id and en`, () => {
          // The copy functions never touch `this`, so taking one off the object is safe.
          // eslint-disable-next-line @typescript-eslint/unbound-method
          const build = studentEmailCopy[key] as (
            locale: 'id' | 'en',
            p: unknown,
          ) => import('./student-email').EmailSpec;
          const id = build('id', params);
          const en = build('en', params);
          expect(en.paragraphs).toHaveLength(id.paragraphs.length);
          expect(en.details?.length).toBe(id.details?.length);
          expect(en.closing?.length).toBe(id.closing?.length);
          expect(!!en.code).toBe(!!id.code);
          expect(!!en.cta?.url).toBe(!!id.cta?.url);
        });
      });
    });
  }
});

describe('adminEmailCopy.seatModeChanged parity between Indonesian and English', () => {
  const variants: Parameters<typeof adminEmailCopy.seatModeChanged>[1][] = [
    {
      studentName: 'Budi',
      nim: '121140001',
      date: '2026-11-03',
      startTime: '09:00',
      endTime: '10:00',
      fromMode: 'async',
      toMode: 'sync_luring',
      remaining: { luring: 0, async: 2 },
      url: URL_A,
    },
    {
      studentName: 'Budi',
      nim: '121140001',
      date: '2026-11-03',
      startTime: '09:00',
      endTime: '10:00',
      fromMode: 'sync_luring',
      toMode: 'async',
      remaining: { luring: 1, async: null },
      url: null,
    },
  ];

  variants.forEach((params, index) => {
    it(`variant ${index} has the same structure in id and en`, () => {
      const id = adminEmailCopy.seatModeChanged('id', params);
      const en = adminEmailCopy.seatModeChanged('en', params);
      expect(en.paragraphs).toHaveLength(id.paragraphs.length);
      expect(en.details?.length).toBe(id.details?.length);
      expect(en.closing?.length).toBe(id.closing?.length);
      expect(!!en.cta?.url).toBe(!!id.cta?.url);
      expect(!!en.textLink).toBe(!!id.textLink);
    });
  });
});
