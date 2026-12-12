import {
  type Locale,
  formatDateTimeWib,
  formatDayLabel,
  statusLabel,
} from '../common/i18n';
import { type EmailSpec, escapeMarkdown, plainNote } from './student-email';

type Url = string | null;

export const BIMBINGAN_MODE_LABEL: Record<string, Record<Locale, string>> = {
  async: { id: 'Asynchronous', en: 'Asynchronous' },
  sync_luring: { id: 'Sync Luring', en: 'In-person Sync' },
  sync_daring: { id: 'Sync Daring', en: 'Live Online Sync' },
  hybrid: {
    id: 'Hybrid (Sync Luring + Async)',
    en: 'Hybrid (in person + async)',
  },
};

/** Only meaningful for category "Bimbingan": a "Mode Bimbingan" row, plus a
 * second row for the room (Sync Luring) or Google Meet link (Sync Daring) —
 * Async has neither, its session runs directly through the system. */
function bimbinganModeDetails(
  locale: Locale,
  mode: string | null,
  location: string | null,
): [string, string][] {
  const label = mode ? BIMBINGAN_MODE_LABEL[mode]?.[locale] : undefined;
  if (!label) return [];
  const rows: [string, string][] = [
    [locale === 'en' ? 'Supervision Mode' : 'Mode Bimbingan', label],
  ];
  if (location && mode === 'sync_daring') {
    rows.push([
      locale === 'en' ? 'Google Meet Link' : 'Link Google Meet',
      location,
    ]);
  } else if (location && mode === 'sync_luring') {
    rows.push([locale === 'en' ? 'Room' : 'Ruangan', location]);
  }
  return rows;
}

const ASYNC_MODE_NOTE: Record<Locale, string> = {
  id: 'Pastikan sudah melalui bimbingan luring sebelumnya dan mendapat persetujuan dari dosen pembimbing untuk mode Async. Harap menunggu 2-3 hari kerja untuk koreksi dari dosen.',
  en: "Make sure you've already had an in-person supervision session and your supervisor approved Async mode for you. Please allow 2-3 business days for your supervisor's feedback.",
};

/**
 * Every student-facing email, in both languages. Indonesian is the original
 * wording; English mirrors it. Adding a language means adding one more branch
 * here — the renderer and the senders don't change.
 */
export const studentEmailCopy = {
  perwalianDecision(
    locale: Locale,
    p: { nim: string; approved: boolean; reason: string | null; url: Url },
  ): EmailSpec {
    return locale === 'en'
      ? {
          subject: p.approved
            ? 'Your academic advising request was approved'
            : 'Your academic advising request was declined',
          heading: p.approved ? 'Request approved' : 'Request declined',
          greeting: `Hello ${escapeMarkdown(p.nim)},`,
          paragraphs: p.approved
            ? [
                'You are now registered as an advisee for the **Perwalian** assistant. Access opens as soon as the chatbot is released.',
              ]
            : ['Your request to register as an advisee was declined.'],
          details: !p.approved && p.reason ? [['Reason', p.reason]] : undefined,
          cta: p.url ? { label: 'Open Perwalian', url: p.url } : undefined,
          textLink: p.url ? `Perwalian: ${p.url}` : undefined,
        }
      : {
          subject: p.approved
            ? 'Pengajuan mahasiswa wali kamu disetujui'
            : 'Pengajuan mahasiswa wali kamu ditolak',
          heading: p.approved ? 'Pengajuan disetujui' : 'Pengajuan ditolak',
          greeting: `Halo ${escapeMarkdown(p.nim)},`,
          paragraphs: p.approved
            ? [
                'Kamu sekarang terdaftar sebagai mahasiswa wali untuk asisten **Perwalian**. Akses dibuka begitu chatbot dirilis.',
              ]
            : ['Pengajuan kamu sebagai mahasiswa wali ditolak.'],
          details: !p.approved && p.reason ? [['Alasan', p.reason]] : undefined,
          cta: p.url ? { label: 'Buka Perwalian', url: p.url } : undefined,
          textLink: p.url ? `Perwalian: ${p.url}` : undefined,
        };
  },

  revisionDecided(
    locale: Locale,
    p: {
      name: string;
      date: string;
      approved: boolean;
      dosenNotes: string | null;
      url: Url;
    },
  ): EmailSpec {
    return locale === 'en'
      ? {
          subject: p.approved
            ? `Your revision for ${p.date} was approved`
            : `Your revision for ${p.date} was declined`,
          heading: p.approved ? 'Revision approved' : 'Revision declined',
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: p.approved
            ? [
                `Your supervisor approved your revision request for the **${p.date}** session. Your changes are now in your Supervision History and the entry is waiting for review again.`,
              ]
            : [
                `Your supervisor declined your revision request for the **${p.date}** session. The entry stays as it was.`,
              ],
          details: p.dosenNotes
            ? [["Supervisor's note", p.dosenNotes]]
            : undefined,
          cta: p.url
            ? { label: 'Open Student Dashboard', url: p.url }
            : undefined,
          textLink: p.url ? `Student Dashboard: ${p.url}` : undefined,
        }
      : {
          subject: p.approved
            ? `Revisi untuk bimbingan ${p.date} disetujui`
            : `Revisi untuk bimbingan ${p.date} ditolak`,
          heading: p.approved ? 'Revisi disetujui' : 'Revisi ditolak',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: p.approved
            ? [
                `Dosen pembimbing menyetujui permintaan revisi untuk bimbingan tanggal **${p.date}**. Perubahanmu sudah masuk ke Riwayat Bimbingan dan menunggu ditinjau ulang.`,
              ]
            : [
                `Dosen pembimbing menolak permintaan revisi untuk bimbingan tanggal **${p.date}**. Riwayatnya tetap seperti semula.`,
              ],
          details: p.dosenNotes ? [['Catatan dosen', p.dosenNotes]] : undefined,
          cta: p.url
            ? { label: 'Buka Dashboard Mahasiswa', url: p.url }
            : undefined,
          textLink: p.url ? `Dashboard Mahasiswa: ${p.url}` : undefined,
        };
  },

  announcement(
    locale: Locale,
    p: {
      name: string;
      title: string;
      body: string;
      urgent: boolean;
      url: Url;
    },
  ): EmailSpec {
    // The supervisor's own words, in whatever language they wrote them: only
    // the frame around them follows the student's language.
    const paragraphs = p.body
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    return locale === 'en'
      ? {
          subject: `${p.urgent ? '[URGENT] ' : ''}Announcement: ${p.title}`,
          heading: p.title,
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            ...(p.urgent
              ? ['**Urgent announcement from your supervisor.**']
              : []),
            ...paragraphs,
          ],
          cta: p.url
            ? { label: 'Open Student Dashboard', url: p.url }
            : undefined,
          textLink: p.url ? `Student Dashboard: ${p.url}` : undefined,
        }
      : {
          subject: `${p.urgent ? '[PENTING] ' : ''}Pengumuman: ${p.title}`,
          heading: p.title,
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            ...(p.urgent
              ? ['**Pengumuman penting dari dosen pembimbing.**']
              : []),
            ...paragraphs,
          ],
          cta: p.url
            ? { label: 'Buka Dashboard Mahasiswa', url: p.url }
            : undefined,
          textLink: p.url ? `Dashboard Mahasiswa: ${p.url}` : undefined,
        };
  },

  reviewed(
    locale: Locale,
    p: {
      name: string;
      date: string;
      status: string;
      dosenNotes: string | null;
      url: Url;
    },
  ): EmailSpec {
    const status = statusLabel(p.status, locale);
    return locale === 'en'
      ? {
          subject: `Supervisor's notes for your ${p.date} session`,
          heading: 'Your supervisor left notes on your session',
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Your supervisor has reviewed your progress for **${p.date}**.`,
          ],
          details: [
            ['Status', status],
            ...(p.dosenNotes
              ? ([["Supervisor's notes", plainNote(p.dosenNotes)]] as [
                  string,
                  string,
                ][])
              : []),
          ],
          cta: p.url
            ? { label: 'Open Student Dashboard', url: p.url }
            : undefined,
          textLink: p.url
            ? `Open the Student Dashboard for details: ${p.url}`
            : undefined,
        }
      : {
          subject: `Catatan dosen untuk bimbingan ${p.date}`,
          heading: 'Catatan dosen untuk bimbingan kamu',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Dosen pembimbing telah meninjau progress bimbingan tanggal **${p.date}**.`,
          ],
          details: [
            ['Status', status],
            ...(p.dosenNotes
              ? ([['Catatan dosen', plainNote(p.dosenNotes)]] as [
                  string,
                  string,
                ][])
              : []),
          ],
          cta: p.url
            ? { label: 'Buka Dashboard Mahasiswa', url: p.url }
            : undefined,
          textLink: p.url
            ? `Buka Dashboard Mahasiswa untuk melihat detailnya: ${p.url}`
            : undefined,
        };
  },

  noActivity(
    locale: Locale,
    p: { name: string; weeks: number; url: Url },
  ): EmailSpec {
    return locale === 'en'
      ? {
          subject: 'Reminder: no supervision sessions recorded yet',
          heading: 'No supervision sessions recorded yet',
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `It has been **${p.weeks} weeks** since you were registered as a supervised student, but no supervision history has been recorded.`,
            'Please book a supervision slot and meet your supervisor soon.',
          ],
          cta: p.url
            ? { label: 'Book a Supervision Slot', url: p.url }
            : undefined,
          textLink: p.url
            ? `Book a supervision slot here: ${p.url}`
            : undefined,
        }
      : {
          subject: 'Pengingat: belum ada bimbingan tercatat',
          heading: 'Belum ada bimbingan tercatat',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Sudah **${p.weeks} minggu** sejak kamu terdaftar sebagai mahasiswa bimbingan, tapi belum ada riwayat bimbingan yang tercatat.`,
            'Segera daftarkan jadwal bimbingan dan temui dosen pembimbing.',
          ],
          cta: p.url
            ? { label: 'Daftar Jadwal Bimbingan', url: p.url }
            : undefined,
          textLink: p.url
            ? `Daftar jadwal bimbingan di sini: ${p.url}`
            : undefined,
        };
  },

  fillReminder(
    locale: Locale,
    p: {
      name: string;
      date: string;
      start: string;
      end: string;
      location: string | null;
      bimbinganMode: string | null;
      /** `first` goes out 48 hours before the session, `second` 27 hours before. */
      stage: 'first' | 'second';
      /** When the riwayat is due (hours before the session starts). */
      deadline: Date;
      fillDeadlineHours?: number;
      url: Url;
    },
  ): EmailSpec {
    const deadlineHours = p.fillDeadlineHours ?? 24;
    const day = formatDayLabel(p.date, locale);
    const due = `${formatDateTimeWib(p.deadline, locale)} WIB`;
    const details = bimbinganModeDetails(locale, p.bimbinganMode, p.location);
    const asyncNote =
      p.bimbinganMode === 'async' ? [ASYNC_MODE_NOTE[locale]] : [];
    const last = p.stage === 'second';
    return locale === 'en'
      ? {
          subject: last
            ? 'Last reminder: fill in your Supervision History today'
            : 'Reminder: fill in your Supervision History before the deadline',
          heading: last
            ? 'The Supervision History deadline is close'
            : 'Supervision History not filled in yet',
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `You booked a supervision session on **${day}** at **${p.start}-${p.end}**, but you haven't filled in the Supervision History for this date yet.`,
            `It must be filled in **at least ${deadlineHours} hours before the session starts**, which is **${due}**. After that this session is cancelled automatically and your supervision booking is blocked for a while. If it happens twice in a row, the block stays until your supervisor lifts it.`,
          ],
          details,
          closing: asyncNote,
          cta: p.url
            ? { label: 'Fill in Supervision History', url: p.url }
            : undefined,
          textLink: p.url
            ? `Fill in your Supervision History here: ${p.url}`
            : undefined,
        }
      : {
          subject: last
            ? 'Pengingat terakhir: isi Riwayat Bimbingan hari ini'
            : 'Pengingat: isi Riwayat Bimbingan sebelum batas waktu',
          heading: last
            ? 'Batas pengisian Riwayat Bimbingan sudah dekat'
            : 'Belum mengisi Riwayat Bimbingan',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Kamu sudah memilih jadwal bimbingan tanggal **${day}** pukul **${p.start}-${p.end}**, tapi belum mengisi Riwayat Bimbingan untuk tanggal ini.`,
            `Riwayat wajib diisi **paling lambat ${deadlineHours} jam sebelum jadwal dimulai**, yaitu **${due}**. Lewat dari itu, jadwal otomatis dibatalkan dan pendaftaran bimbinganmu diblokir sementara. Kalau terjadi dua kali berturut-turut, blokirnya permanen sampai dosen pembimbing membukanya.`,
          ],
          details,
          closing: asyncNote,
          cta: p.url
            ? { label: 'Isi Riwayat Bimbingan', url: p.url }
            : undefined,
          textLink: p.url
            ? `Isi Riwayat Bimbingan di sini: ${p.url}`
            : undefined,
        };
  },

  sessionReminder(
    locale: Locale,
    p: {
      name: string;
      date: string;
      start: string;
      end: string;
      location: string | null;
      bimbinganMode: string | null;
      nextChapter: string | null;
      hoursBefore?: number;
      url: Url;
    },
  ): EmailSpec {
    const hours = p.hoursBefore ?? 1;
    const enHours = hours === 1 ? '1 hour' : `${hours} hours`;
    const day = formatDayLabel(p.date, locale);
    // A mode row (plus room/Meet link) replaces the old plain "Room" row —
    // Async has neither, so it falls through to the chapter row alone.
    const details = [
      ...bimbinganModeDetails(locale, p.bimbinganMode, p.location),
      ...(p.bimbinganMode === null && p.location
        ? ([[locale === 'en' ? 'Room' : 'Ruangan', p.location]] as [
            string,
            string,
          ][])
        : []),
      ...(p.nextChapter
        ? ([
            [
              locale === 'en'
                ? 'Chapter to prepare'
                : 'Bab yang perlu disiapkan',
              p.nextChapter,
            ],
          ] as [string, string][])
        : []),
    ];
    const closingAsync =
      p.bimbinganMode === 'async' ? [ASYNC_MODE_NOTE[locale]] : [];
    return locale === 'en'
      ? {
          subject: `Reminder: your supervision session starts in ${enHours}`,
          heading: `Your supervision session starts in ${enHours}`,
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Your supervision session on **${day}** at **${p.start}-${p.end}** starts in ${enHours}.`,
          ],
          details,
          closing: [
            "You've already filled in the Supervision History for this date — see you at the session!",
            ...closingAsync,
          ],
          cta: p.url ? { label: 'View Schedule', url: p.url } : undefined,
          textLink: p.url ? `View your schedule: ${p.url}` : undefined,
        }
      : {
          subject: `Pengingat: bimbingan kamu dimulai ${hours} jam lagi`,
          heading: `Bimbingan kamu dimulai ${hours} jam lagi`,
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Jadwal bimbinganmu **${day}** pukul **${p.start}-${p.end}** akan dimulai dalam ${hours} jam.`,
          ],
          details,
          closing: [
            'Riwayat Bimbingan untuk tanggal ini sudah kamu isi — sampai jumpa di sesi bimbingan!',
            ...closingAsync,
          ],
          cta: p.url ? { label: 'Lihat Jadwal', url: p.url } : undefined,
          textLink: p.url ? `Lihat jadwalmu: ${p.url}` : undefined,
        };
  },

  bimbinganBlocked(
    locale: Locale,
    p: {
      name: string;
      /** The session that was cancelled for a missing riwayat. */
      date: string;
      kind: 'temporary' | 'permanent';
      /** Temporary block only: when it ends. */
      until: Date | null;
      fillDeadlineHours?: number;
      url: Url;
    },
  ): EmailSpec {
    const deadlineHours = p.fillDeadlineHours ?? 24;
    const day = formatDayLabel(p.date, locale);
    const temporary = p.kind === 'temporary';
    const until = p.until ? `${formatDateTimeWib(p.until, locale)} WIB` : '';
    return locale === 'en'
      ? {
          subject: temporary
            ? 'Your supervision booking is blocked for now'
            : 'Your supervision booking is blocked',
          heading: temporary
            ? 'Supervision booking blocked for now'
            : 'Supervision booking blocked',
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: temporary
            ? [
                `Your supervision session on **${day}** was cancelled automatically because the Supervision History was not filled in ${deadlineHours} hours before it started. For that reason you **cannot book new supervision sessions** until **${until}**.`,
                'Sessions you already booked stay as they are. If your next session is also cancelled automatically, the block becomes **permanent** until your supervisor lifts it.',
              ]
            : [
                `Two of your supervision sessions in a row were cancelled automatically because the Supervision History was not filled in ${deadlineHours} hours before they started (the latest was **${day}**).`,
                'You **cannot book new supervision sessions** until your supervisor lifts the block. Please contact your supervisor to talk about it.',
              ],
          cta: p.url ? { label: 'View Schedule', url: p.url } : undefined,
          textLink: p.url ? `View your schedule: ${p.url}` : undefined,
        }
      : {
          subject: temporary
            ? 'Pendaftaran bimbingan kamu diblokir sementara'
            : 'Pendaftaran bimbingan kamu diblokir',
          heading: temporary
            ? 'Pendaftaran bimbingan diblokir sementara'
            : 'Pendaftaran bimbingan diblokir',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: temporary
            ? [
                `Jadwal bimbingan tanggal **${day}** dibatalkan otomatis karena Riwayat Bimbingan belum diisi ${deadlineHours} jam sebelum jadwal dimulai. Karena itu kamu **tidak bisa mendaftar jadwal bimbingan baru** sampai **${until}**.`,
                'Jadwal yang sudah kamu pilih sebelumnya tetap berlaku. Kalau jadwal berikutnya juga dibatalkan otomatis, blokirnya menjadi **permanen** sampai dosen pembimbing membukanya.',
              ]
            : [
                `Dua jadwal bimbingan kamu berturut-turut dibatalkan otomatis karena Riwayat Bimbingan tidak diisi ${deadlineHours} jam sebelum jadwal dimulai (yang terakhir tanggal **${day}**).`,
                'Kamu **tidak bisa mendaftar jadwal bimbingan baru** sampai dosen pembimbing membuka blokir. Silakan hubungi dosen pembimbing untuk membahasnya.',
              ],
          cta: p.url ? { label: 'Lihat Jadwal', url: p.url } : undefined,
          textLink: p.url ? `Lihat jadwalmu: ${p.url}` : undefined,
        };
  },

  bimbinganUnblocked(locale: Locale, p: { name: string; url: Url }): EmailSpec {
    return locale === 'en'
      ? {
          subject: 'Your supervision booking block was lifted',
          heading: 'Supervision booking is open again',
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            'Your supervisor lifted the block on your supervision booking. You can book supervision sessions again.',
            'Please remember to fill in the Supervision History **before the deadline set on your session (24 hours before by default)**, otherwise the session is cancelled automatically.',
          ],
          cta: p.url
            ? { label: 'Book a Supervision Slot', url: p.url }
            : undefined,
          textLink: p.url
            ? `Book a supervision slot here: ${p.url}`
            : undefined,
        }
      : {
          subject: 'Blokir pendaftaran bimbingan kamu dibuka',
          heading: 'Pendaftaran bimbingan dibuka kembali',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            'Dosen pembimbing sudah membuka blokir pendaftaran bimbinganmu. Kamu bisa mendaftar jadwal bimbingan lagi.',
            'Ingat untuk mengisi Riwayat Bimbingan **sebelum batas waktu sesi yang ditentukan (bawaan 24 jam sebelum jadwal dimulai)**, kalau tidak jadwalnya otomatis dibatalkan.',
          ],
          cta: p.url
            ? { label: 'Daftar Jadwal Bimbingan', url: p.url }
            : undefined,
          textLink: p.url
            ? `Daftar jadwal bimbingan di sini: ${p.url}`
            : undefined,
        };
  },

  bookingCancelled(
    locale: Locale,
    p: {
      name: string;
      date: string;
      start: string;
      end: string;
      location: string | null;
      fillDeadlineHours?: number;
      url: Url;
    },
  ): EmailSpec {
    const deadlineHours = p.fillDeadlineHours ?? 24;
    const day = formatDayLabel(p.date, locale);
    return locale === 'en'
      ? {
          subject: 'Your supervision slot was cancelled automatically',
          heading: 'Supervision slot cancelled automatically',
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `You didn't submit your Supervision History by the deadline (${deadlineHours} hours before the session starts), so you are **no longer registered** for this slot:`,
          ],
          details: [
            ['Date', day],
            ['Time', `${p.start}-${p.end}`],
            ...(p.location
              ? ([['Room', p.location]] as [string, string][])
              : []),
          ],
          closing: ['Please book another available supervision slot.'],
          cta: p.url
            ? { label: 'Book a Supervision Slot', url: p.url }
            : undefined,
          textLink: p.url
            ? `Book a supervision slot here: ${p.url}`
            : undefined,
        }
      : {
          subject: 'Jadwal bimbingan dibatalkan otomatis',
          heading: 'Jadwal bimbingan dibatalkan otomatis',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Kamu tidak submit Riwayat Bimbingan sampai batas waktu yang ditentukan (${deadlineHours} jam sebelum jadwal dimulai), jadi kamu **tidak terdaftar lagi** untuk bimbingan di jadwal berikut:`,
          ],
          details: [
            ['Hari/Tanggal', day],
            ['Waktu', `${p.start}-${p.end}`],
            ...(p.location
              ? ([['Ruangan', p.location]] as [string, string][])
              : []),
          ],
          closing: [
            'Silakan daftar ulang untuk jadwal bimbingan lain yang masih tersedia.',
          ],
          cta: p.url
            ? { label: 'Daftar Jadwal Bimbingan', url: p.url }
            : undefined,
          textLink: p.url
            ? `Daftar jadwal bimbingan di sini: ${p.url}`
            : undefined,
        };
  },

  scheduleAvailable(
    locale: Locale,
    p: {
      activities: {
        title: string;
        date: string;
        startTime: string;
        endTime: string;
        location: string | null;
        quota: number;
        // Set only for a hybrid session, which has a separate Async quota.
        asyncQuota: number | null;
        fillDeadlineHours?: number;
      }[];
      url: Url;
    },
  ): EmailSpec {
    const deadlineOf = (item: (typeof p.activities)[number]) =>
      item.fillDeadlineHours ?? 24;
    const quotaText = (item: (typeof p.activities)[number]) => {
      if (item.asyncQuota === null) {
        return locale === 'en' ? `quota ${item.quota}` : `kuota ${item.quota}`;
      }
      return locale === 'en'
        ? `quota ${item.quota} in person · ${item.asyncQuota} async`
        : `kuota Luring ${item.quota} · Async ${item.asyncQuota}`;
    };
    const deadlineText = (item: (typeof p.activities)[number]) => {
      const hours = deadlineOf(item);
      return locale === 'en'
        ? `report due H-${hours}h before`
        : `laporan wajib dikumpulkan H-${hours} jam`;
    };
    const line = (item: (typeof p.activities)[number]) =>
      [
        formatDayLabel(item.date, locale),
        `${item.startTime}-${item.endTime}`,
        item.location,
        quotaText(item),
        deadlineText(item),
      ]
        .filter(Boolean)
        .join(' · ');
    const details = p.activities.map((item): [string, string] => [
      item.title,
      line(item),
    ]);
    const uniqueDeadlines = [...new Set(p.activities.map(deadlineOf))];
    const sharedDeadline =
      uniqueDeadlines.length === 1 ? uniqueDeadlines[0] : null;
    return locale === 'en'
      ? {
          subject: 'New supervision slots are available',
          heading: 'New supervision slots available',
          greeting: 'Hello,',
          paragraphs: [
            sharedDeadline !== null
              ? `Your supervisor has added supervision slots with limited quota that you can book in the next 7 days. Supervision History/report must be submitted at least **H-${sharedDeadline} hours** before the session:`
              : 'Your supervisor has added supervision slots with limited quota that you can book in the next 7 days. Please submit your Supervision History/report by the H-hour deadline shown on each slot:',
          ],
          details,
          cta: p.url
            ? { label: 'Open Supervision Schedule', url: p.url }
            : undefined,
          textLink: p.url ? `Book a supervision slot: ${p.url}` : undefined,
        }
      : {
          subject: 'Jadwal bimbingan terbaru sudah tersedia',
          heading: 'Jadwal bimbingan terbaru tersedia',
          greeting: 'Halo,',
          paragraphs: [
            sharedDeadline !== null
              ? `Dosen pembimbing telah menambahkan jadwal bimbingan berkuota yang dapat didaftarkan dalam 7 hari ke depan. Laporan/Riwayat Bimbingan wajib dikumpulkan paling lambat **H-${sharedDeadline} jam** sebelum jadwal dimulai:`
              : 'Dosen pembimbing telah menambahkan jadwal bimbingan berkuota yang dapat didaftarkan dalam 7 hari ke depan. Laporan/Riwayat Bimbingan wajib dikumpulkan sesuai batas waktu H-jam pada masing-masing jadwal:',
          ],
          details,
          cta: p.url
            ? { label: 'Buka Jadwal Bimbingan', url: p.url }
            : undefined,
          textLink: p.url ? `Daftar jadwal bimbingan: ${p.url}` : undefined,
        };
  },

  requestApproved(locale: Locale, p: { name: string; url: Url }): EmailSpec {
    return locale === 'en'
      ? {
          subject: 'Your supervision registration was approved',
          heading: 'Your supervision registration was approved',
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            'Your request to register as a supervised student has been **approved** by your supervisor.',
            'You can now log in to the Student Dashboard with your ITERA Gmail account.',
          ],
          cta: p.url ? { label: 'Log In Now', url: p.url } : undefined,
          textLink: p.url ? `Log in here: ${p.url}` : undefined,
        }
      : {
          subject: 'Pendaftaran bimbingan kamu disetujui',
          heading: 'Pendaftaran bimbingan kamu disetujui',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            'Permintaan pendaftaranmu sebagai mahasiswa bimbingan telah **disetujui** dosen pembimbing.',
            'Kamu sekarang bisa login ke Dashboard Mahasiswa menggunakan akun Gmail ITERA kamu.',
          ],
          cta: p.url ? { label: 'Login Sekarang', url: p.url } : undefined,
          textLink: p.url ? `Login di sini: ${p.url}` : undefined,
        };
  },

  /** Capstone-only: a teammate invites this student onto the same booked
   * bimbingan sitting. Two separate action links (accept/decline) instead
   * of the usual single `cta`, since the whole point is choosing between
   * them — `cta` carries the primary "Setujui" action, and the decline
   * link travels as a plain markdown-lite link in its own paragraph. */
  groupInviteReceived(
    locale: Locale,
    p: {
      inviterName: string;
      date: string;
      startTime: string;
      endTime: string;
      location: string | null;
      /** The mode the invitee joins in (the host seat's mode). Null keeps the
       * plain wording; otherwise a mode row replaces the inline room, and
       * Async (which has no room) gets the approval note. */
      bimbinganMode: string | null;
      acceptUrl: Url;
      declineUrl: Url;
    },
  ): EmailSpec {
    const day = formatDayLabel(p.date, locale);
    const modeRows = bimbinganModeDetails(locale, p.bimbinganMode, p.location);
    const inlineLocation =
      p.location && modeRows.length === 0
        ? ` · ${escapeMarkdown(p.location)}`
        : '';
    const when = `${day}, ${p.startTime}-${p.endTime}${inlineLocation}`;
    const asyncNote =
      p.bimbinganMode === 'async' ? [ASYNC_MODE_NOTE[locale]] : [];
    return locale === 'en'
      ? {
          subject: `${p.inviterName} invited you to a supervision session`,
          heading: 'Supervision session invitation',
          greeting: 'Hello,',
          paragraphs: [
            `**${escapeMarkdown(p.inviterName)}** invited you, as a fellow Capstone teammate, to join their supervision slot on **${when}**.`,
            "Accepting uses one of that slot's available seats, same as booking it directly — if it has since filled up, accepting may no longer be possible.",
          ],
          details: modeRows.length ? modeRows : undefined,
          cta: p.acceptUrl
            ? { label: 'Accept Invitation', url: p.acceptUrl }
            : undefined,
          closing:
            asyncNote.length || p.declineUrl
              ? [
                  ...asyncNote,
                  ...(p.declineUrl
                    ? [
                        `Can't make it? [Decline the invitation](${p.declineUrl}).`,
                      ]
                    : []),
                ]
              : undefined,
          textLink: p.acceptUrl ? `Accept here: ${p.acceptUrl}` : undefined,
        }
      : {
          subject: `${p.inviterName} mengundangmu ke sesi bimbingan`,
          heading: 'Undangan sesi bimbingan',
          greeting: 'Halo,',
          paragraphs: [
            `**${escapeMarkdown(p.inviterName)}** mengundangmu, sebagai teman satu tim Capstone, untuk bergabung ke jadwal bimbingannya pada **${when}**.`,
            'Menyetujui akan memakai satu kuota jadwal ini, sama seperti mendaftar langsung — kalau kuotanya sudah penuh, persetujuan bisa jadi tidak berhasil.',
          ],
          details: modeRows.length ? modeRows : undefined,
          cta: p.acceptUrl
            ? { label: 'Setujui Undangan', url: p.acceptUrl }
            : undefined,
          closing:
            asyncNote.length || p.declineUrl
              ? [
                  ...asyncNote,
                  ...(p.declineUrl
                    ? [
                        `Tidak bisa hadir? [Tolak undangan ini](${p.declineUrl}).`,
                      ]
                    : []),
                ]
              : undefined,
          textLink: p.acceptUrl ? `Setujui di sini: ${p.acceptUrl}` : undefined,
        };
  },

  /** Notifies the inviter once their teammate has responded. */
  groupInviteResponded(
    locale: Locale,
    p: { teammateName: string; accepted: boolean; date: string; url: Url },
  ): EmailSpec {
    const day = formatDayLabel(p.date, locale);
    return locale === 'en'
      ? {
          subject: p.accepted
            ? `${p.teammateName} accepted your supervision invitation`
            : `${p.teammateName} declined your supervision invitation`,
          heading: p.accepted ? 'Invitation accepted' : 'Invitation declined',
          greeting: 'Hello,',
          paragraphs: p.accepted
            ? [
                `**${escapeMarkdown(p.teammateName)}** will join your supervision session on **${day}**.`,
              ]
            : [
                `**${escapeMarkdown(p.teammateName)}** won't be joining your supervision session on **${day}**. Your session itself is unaffected.`,
              ],
          cta: p.url
            ? { label: 'Open Supervision Schedule', url: p.url }
            : undefined,
          textLink: p.url ? `View your schedule: ${p.url}` : undefined,
        }
      : {
          subject: p.accepted
            ? `${p.teammateName} menyetujui undangan bimbinganmu`
            : `${p.teammateName} menolak undangan bimbinganmu`,
          heading: p.accepted ? 'Undangan disetujui' : 'Undangan ditolak',
          greeting: 'Halo,',
          paragraphs: p.accepted
            ? [
                `**${escapeMarkdown(p.teammateName)}** akan bergabung di sesi bimbinganmu pada **${day}**.`,
              ]
            : [
                `**${escapeMarkdown(p.teammateName)}** tidak jadi bergabung di sesi bimbinganmu pada **${day}**. Jadwal bimbinganmu sendiri tidak terpengaruh.`,
              ],
          cta: p.url
            ? { label: 'Buka Jadwal Bimbingan', url: p.url }
            : undefined,
          textLink: p.url ? `Lihat jadwalmu: ${p.url}` : undefined,
        };
  },

  requestRejected(
    locale: Locale,
    p: { name: string; reason: string | null },
  ): EmailSpec {
    return locale === 'en'
      ? {
          subject: "Your supervision registration couldn't be processed",
          heading: "Your supervision registration couldn't be processed",
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            "Your request to register as a supervised student couldn't be approved by your supervisor.",
          ],
          details: p.reason ? [['Note', p.reason]] : [],
          closing: [
            'Contact your supervisor for more information, or submit again after correcting your details.',
          ],
        }
      : {
          subject: 'Pendaftaran bimbingan kamu belum dapat diproses',
          heading: 'Pendaftaran bimbingan belum dapat diproses',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            'Permintaan pendaftaranmu sebagai mahasiswa bimbingan belum dapat disetujui oleh dosen pembimbing.',
          ],
          details: p.reason ? [['Catatan', p.reason]] : [],
          closing: [
            'Hubungi dosen pembimbing untuk informasi lebih lanjut, atau ajukan kembali setelah data diperbaiki.',
          ],
        };
  },

  plagiarismReviewed(
    locale: Locale,
    p: { name: string; status: string; dosenNotes: string | null; url: Url },
  ): EmailSpec {
    const status = statusLabel(p.status, locale);
    const message =
      locale === 'en'
        ? p.status === 'Disetujui'
          ? 'Your BAP document and plagiarism check were approved by your supervisor.'
          : p.status === 'Perlu Revisi'
            ? 'The plagiarism check shows a similarity that needs revision. Please fix it and re-upload the BAP document through the Student Dashboard.'
            : `Your plagiarism check submission status was updated to "${status}".`
        : p.status === 'Disetujui'
          ? 'Dokumen BAP dan cek plagiarisme kamu sudah disetujui dosen pembimbing.'
          : p.status === 'Perlu Revisi'
            ? 'Hasil cek plagiarisme menunjukkan similarity yang perlu direvisi. Silakan perbaiki dan unggah ulang dokumen BAP melalui Dashboard Mahasiswa.'
            : `Status pengajuan cek plagiarisme kamu diperbarui menjadi "${status}".`;
    return locale === 'en'
      ? {
          subject: `Your plagiarism check result: ${status}`,
          heading: `Your plagiarism check result: ${status}`,
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [message],
          details: p.dosenNotes ? [["Supervisor's notes", p.dosenNotes]] : [],
          cta: p.url
            ? { label: 'Open Student Dashboard', url: p.url }
            : undefined,
          textLink: p.url ? `Open the Student Dashboard: ${p.url}` : undefined,
        }
      : {
          subject: `Hasil cek plagiarisme kamu: ${status}`,
          heading: `Hasil cek plagiarisme kamu: ${status}`,
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [message],
          details: p.dosenNotes ? [['Catatan dosen', p.dosenNotes]] : [],
          cta: p.url
            ? { label: 'Buka Dashboard Mahasiswa', url: p.url }
            : undefined,
          textLink: p.url ? `Buka Dashboard Mahasiswa: ${p.url}` : undefined,
        };
  },

  approvalLetterReviewed(
    locale: Locale,
    p: {
      name: string;
      type: 'proposal' | 'sidang';
      status: string;
      reviewNote: string | null;
      url: Url;
    },
  ): EmailSpec {
    const status = statusLabel(p.status, locale);
    const letterName =
      locale === 'en'
        ? p.type === 'proposal'
          ? 'proposal seminar approval letter'
          : 'final exam approval letter'
        : p.type === 'proposal'
          ? 'surat persetujuan seminar proposal'
          : 'surat persetujuan sidang akhir';
    const message =
      locale === 'en'
        ? p.status === 'Disetujui'
          ? `Your ${letterName} was approved by your supervisor — the signed PDF, with a QR code standing in for their signature, is ready to download.`
          : p.status === 'Perlu Revisi'
            ? `Your supervisor requested a revision on your ${letterName}. Please check the note below and submit it again through the Student Dashboard.`
            : `Your ${letterName} status was updated to "${status}".`
        : p.status === 'Disetujui'
          ? `${letterName.charAt(0).toUpperCase()}${letterName.slice(1)} kamu sudah disetujui dosen pembimbing — PDF bertanda tangan digital (QR) sudah bisa diunduh.`
          : p.status === 'Perlu Revisi'
            ? `Dosen pembimbing meminta revisi untuk ${letterName} kamu. Periksa catatan di bawah lalu ajukan kembali melalui Dashboard Mahasiswa.`
            : `Status ${letterName} kamu diperbarui menjadi "${status}".`;
    return locale === 'en'
      ? {
          subject: `Your approval letter result: ${status}`,
          heading: `Your approval letter result: ${status}`,
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [message],
          details: p.reviewNote ? [["Supervisor's notes", p.reviewNote]] : [],
          cta: p.url
            ? { label: 'Open Student Dashboard', url: p.url }
            : undefined,
          textLink: p.url ? `Open the Student Dashboard: ${p.url}` : undefined,
        }
      : {
          subject: `Hasil surat persetujuan kamu: ${status}`,
          heading: `Hasil surat persetujuan kamu: ${status}`,
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [message],
          details: p.reviewNote ? [['Catatan dosen', p.reviewNote]] : [],
          cta: p.url
            ? { label: 'Buka Dashboard Mahasiswa', url: p.url }
            : undefined,
          textLink: p.url ? `Buka Dashboard Mahasiswa: ${p.url}` : undefined,
        };
  },

  extraBooking(
    locale: Locale,
    p: {
      name: string;
      date: string;
      start: string;
      end: string;
      location: string | null;
      /** The booking's effective mode (a hybrid seat's own mode). Null keeps
       * the plain Room row. */
      bimbinganMode: string | null;
      until: Date;
      url: Url;
      /** The session had already ended when the dosen added the student:
       * an attendance recorded after the fact. */
      past?: boolean;
    },
  ): EmailSpec {
    const day = formatDayLabel(p.date, locale);
    const until = formatDateTimeWib(p.until, locale);
    const modeRows = bimbinganModeDetails(locale, p.bimbinganMode, p.location);
    const asyncNote =
      p.bimbinganMode === 'async' ? [ASYNC_MODE_NOTE[locale]] : [];
    const pastNote = p.past
      ? [
          locale === 'en'
            ? 'This session has already taken place: your supervisor recorded your attendance afterwards, so you have 24 hours from now to fill in its history.'
            : 'Sesi ini sudah berlangsung: dosen mencatat kehadiranmu setelahnya, jadi kamu punya waktu 24 jam dari sekarang untuk mengisi riwayatnya.',
        ]
      : [];
    return locale === 'en'
      ? {
          subject: 'Your supervisor added you to a supervision session',
          heading: 'You were added to a supervision session',
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            'Your supervisor added you to the supervision session below, on top of the regular quota. Please fill in your **Supervision History** for it.',
            ...pastNote,
          ],
          details: [
            ['Date', day],
            ['Time', `${p.start}-${p.end}`],
            ...modeRows,
            ...(p.bimbinganMode === null && p.location
              ? ([['Room', p.location]] as [string, string][])
              : []),
            [
              'Deadline to fill in',
              // A session still to come is filled in after it takes place.
              `${until} WIB (${p.past ? '24 hours from now' : '24 hours after the session ends'})`,
            ],
          ],
          closing: [
            "If the Supervision History isn't filled in by the deadline, this session is cancelled and counts as a session that didn't take place.",
            ...asyncNote,
          ],
          cta: p.url
            ? { label: 'Fill in Supervision History', url: p.url }
            : undefined,
          textLink: p.url ? `Fill it in here: ${p.url}` : undefined,
        }
      : {
          subject: 'Dosen menambahkan kamu ke sesi bimbingan',
          heading: 'Kamu ditambahkan ke sesi bimbingan',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            'Dosen pembimbing menambahkan kamu ke sesi bimbingan berikut, di luar kuota biasa. Silakan isi **Riwayat Bimbingan** untuk sesi ini.',
            ...pastNote,
          ],
          details: [
            ['Hari/Tanggal', day],
            ['Waktu', `${p.start}-${p.end}`],
            ...modeRows,
            ...(p.bimbinganMode === null && p.location
              ? ([['Ruangan', p.location]] as [string, string][])
              : []),
            [
              'Batas pengisian',
              // Sesi yang belum berlangsung diisi riwayatnya setelah sesi.
              `${until} WIB (${p.past ? '24 jam dari sekarang' : '24 jam setelah sesi selesai'})`,
            ],
          ],
          closing: [
            'Jika riwayat bimbingan belum diisi sampai batas waktu itu, sesi ini dibatalkan dan dianggap tidak ada bimbingan.',
            ...asyncNote,
          ],
          cta: p.url
            ? { label: 'Isi Riwayat Bimbingan', url: p.url }
            : undefined,
          textLink: p.url ? `Isi riwayat di sini: ${p.url}` : undefined,
        };
  },

  /** A student moved their own hybrid booking between Sync Luring and Async.
   * The mode labels are fixed wording; the room comes from the schedule and
   * only goes into a details row. */
  seatModeChanged(
    locale: Locale,
    p: {
      name: string;
      date: string;
      start: string;
      end: string;
      fromMode: string;
      toMode: string;
      location: string | null;
      url: Url;
    },
  ): EmailSpec {
    const day = formatDayLabel(p.date, locale);
    const from = BIMBINGAN_MODE_LABEL[p.fromMode]?.[locale] ?? p.fromMode;
    const to = BIMBINGAN_MODE_LABEL[p.toMode]?.[locale] ?? p.toMode;
    const details: [string, string][] = [
      [locale === 'en' ? 'Date' : 'Hari/Tanggal', day],
      [locale === 'en' ? 'Time' : 'Waktu', `${p.start}-${p.end}`],
      ...bimbinganModeDetails(locale, p.toMode, p.location),
    ];
    const modeNote =
      p.toMode === 'async'
        ? ASYNC_MODE_NOTE[locale]
        : locale === 'en'
          ? 'Come to the room at the scheduled time.'
          : 'Datang ke ruangan sesuai jadwal.';
    return locale === 'en'
      ? {
          subject: 'Your supervision mode was changed',
          heading: 'Supervision mode changed',
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Your supervision session on **${day}** (${p.start}-${p.end}) changed from **${from}** to **${to}**.`,
          ],
          details,
          closing: [
            modeNote,
            'You can still switch modes until the session starts. If you did not make this change, contact your supervisor.',
          ],
          cta: p.url ? { label: 'Open My Schedule', url: p.url } : undefined,
          textLink: p.url ? `Your schedule: ${p.url}` : undefined,
        }
      : {
          subject: 'Mode bimbingan kamu sudah diganti',
          heading: 'Mode bimbingan diganti',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Mode bimbingan kamu untuk sesi **${day}** (${p.start}-${p.end}) sudah diganti dari **${from}** ke **${to}**.`,
          ],
          details,
          closing: [
            modeNote,
            'Kamu masih bisa mengganti mode sampai sesi dimulai. Jika bukan kamu yang mengganti, hubungi dosen pembimbing.',
          ],
          cta: p.url ? { label: 'Lihat Jadwal Saya', url: p.url } : undefined,
          textLink: p.url ? `Jadwal kamu: ${p.url}` : undefined,
        };
  },

  lateFillGranted(
    locale: Locale,
    p: {
      name: string;
      date: string;
      start: string;
      end: string;
      until: Date;
      note: string | null;
      url: Url;
    },
  ): EmailSpec {
    const day = formatDayLabel(p.date, locale);
    const until = formatDateTimeWib(p.until, locale);
    return locale === 'en'
      ? {
          subject: 'Your supervisor reopened your Supervision History',
          heading: 'Supervision History reopened',
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Your supervisor gave you a **one-time extension** to complete your Supervision History for **${day}** (${p.start}-${p.end}).`,
          ],
          details: [
            [
              'Deadline',
              `${until} WIB (24 hours from when the extension was granted)`,
            ],
            ...(p.note
              ? ([["Supervisor's note", p.note]] as [string, string][])
              : []),
          ],
          closing: [
            "After the deadline it can no longer be filled in or completed, and that date counts as a session that didn't take place.",
          ],
          cta: p.url
            ? { label: 'Complete Supervision History', url: p.url }
            : undefined,
          textLink: p.url ? `Complete it here: ${p.url}` : undefined,
        }
      : {
          subject: 'Dosen membuka kembali pengisian riwayat bimbingan',
          heading: 'Pengisian riwayat dibuka kembali',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Dosen pembimbing memberi **kelonggaran satu kali** untuk melengkapi riwayat bimbingan pada **${day}** (${p.start}-${p.end}).`,
          ],
          details: [
            [
              'Batas waktu',
              `${until} WIB (24 jam sejak kelonggaran diberikan)`,
            ],
            ...(p.note
              ? ([['Catatan dosen', p.note]] as [string, string][])
              : []),
          ],
          closing: [
            'Setelah batas itu lewat, riwayat tidak bisa diisi atau dilengkapi lagi dan tanggal tersebut dianggap tidak ada bimbingan.',
          ],
          cta: p.url ? { label: 'Lengkapi Riwayat', url: p.url } : undefined,
          textLink: p.url ? `Lengkapi riwayat di sini: ${p.url}` : undefined,
        };
  },

  /** The dosen reopened one existing riwayat entry for editing ("Buka edit
   * 24 jam"), e.g. because its keterangan was left empty. */
  progressReopened(
    locale: Locale,
    p: { name: string; date: string; until: Date; url: Url },
  ): EmailSpec {
    const day = formatDayLabel(p.date, locale);
    const until = formatDateTimeWib(p.until, locale);
    return locale === 'en'
      ? {
          subject: 'Your supervisor reopened a Supervision History entry',
          heading: 'History entry open for editing',
          greeting: `Hello ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Your supervisor reopened your Supervision History entry for **${day}** so you can complete it, for example its notes, Drive link, file or documents.`,
          ],
          details: [['Open until', `${until} WIB (24 hours from now)`]],
          closing: [
            'After that the entry is locked again and can no longer be changed.',
          ],
          cta: p.url
            ? { label: 'Edit Supervision History', url: p.url }
            : undefined,
          textLink: p.url ? `Edit it here: ${p.url}` : undefined,
        }
      : {
          subject: 'Dosen membuka kembali riwayat bimbingan kamu untuk diedit',
          heading: 'Riwayat dibuka untuk diedit',
          greeting: `Halo ${escapeMarkdown(p.name)},`,
          paragraphs: [
            `Dosen pembimbing membuka kembali riwayat bimbingan kamu pada **${day}** agar bisa kamu lengkapi, misalnya keterangan, link Drive, file, atau dokumennya.`,
          ],
          details: [['Dibuka sampai', `${until} WIB (24 jam dari sekarang)`]],
          closing: ['Setelah itu riwayat terkunci lagi dan tidak bisa diubah.'],
          cta: p.url ? { label: 'Edit Riwayat', url: p.url } : undefined,
          textLink: p.url ? `Edit riwayat di sini: ${p.url}` : undefined,
        };
  },
};
