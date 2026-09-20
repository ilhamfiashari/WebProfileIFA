import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { EMAIL_LOGO_HTML } from '../auth/email-branding';

// Names, progress notes, and dosen notes are all free text a student or
// admin controls (see CreateThesisStudentDto / UpdateMyThesisProfileDto /
// CreateThesisProgressDto), interpolated straight into these HTML emails —
// without this, an HTML/script payload in one of those fields would render
// in the recipient's mail client (most commonly the admin's own inbox, via
// notifyAdminNewProgress). The plain-text `text:` bodies need no escaping;
// only ever call this for values that land inside `html:`.
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// "2026-09-08" -> "Selasa, 8 September 2026" — every reminder/cancellation
// email below states the day name, not just the ISO date, since students
// read these as a schedule to act on, not a log entry.
function formatDayLabel(dateKeyValue: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${dateKeyValue}T00:00:00.000Z`));
}

function requiredEnvironment(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} environment variable is not set`);
  }
  return value;
}

// Same FRONTEND_URL used for the admin password-reset link — points at
// localhost in dev, the real domain in production.
function dashboardUrl(path = '/dashboard-mahasiswa'): string | null {
  const baseUrl = process.env.FRONTEND_URL?.trim();
  if (!baseUrl) return null;
  try {
    return new URL(path, baseUrl).toString();
  } catch {
    return null;
  }
}

/**
 * Best-effort email notifications for the bimbingan flow. Every public
 * method swallows its own errors (logging instead) so a flaky SMTP server
 * can never block a student's progress submission or a dosen's review —
 * callers are free to fire-and-forget these without a try/catch.
 */
@Injectable()
export class ThesisNotificationMailer {
  private readonly logger = new Logger(ThesisNotificationMailer.name);

  private transporter() {
    const host = requiredEnvironment('SMTP_HOST');
    const port = Number(requiredEnvironment('SMTP_PORT'));
    const username = requiredEnvironment('SMTP_USER');
    const password = requiredEnvironment('SMTP_PASSWORD');
    return nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === 'true' || port === 465,
      auth: { user: username, pass: password },
      tls: { minVersion: 'TLSv1.2' },
      disableFileAccess: true,
      disableUrlAccess: true,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }

  /** Sends each batch via BCC, so students never receive one another's
   * addresses. Small batches stay well under common SMTP recipient limits. */
  async notifyStudentsScheduleAvailable(params: {
    recipients: string[];
    activities: {
      title: string;
      date: string;
      startTime: string;
      endTime: string;
      location: string | null;
      quota: number;
    }[];
  }): Promise<void> {
    if (params.recipients.length === 0 || params.activities.length === 0)
      return;
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl('/dashboard-mahasiswa/jadwal');
      const details = params.activities
        .map(
          (item) =>
            `${item.title} · ${formatDayLabel(item.date)} · ${item.startTime}-${item.endTime}${item.location ? ` · ${item.location}` : ''} · kuota ${item.quota}`,
        )
        .join('\n');
      const htmlDetails = params.activities
        .map(
          (item) =>
            `<li><strong>${escapeHtml(item.title)}</strong> · ${escapeHtml(formatDayLabel(item.date))} · ${item.startTime}-${item.endTime}${item.location ? ` · ${escapeHtml(item.location)}` : ''} · kuota ${item.quota}</li>`,
        )
        .join('');
      for (let index = 0; index < params.recipients.length; index += 25) {
        await this.transporter().sendMail({
          from,
          to: from,
          bcc: params.recipients.slice(index, index + 25),
          subject: 'Jadwal bimbingan terbaru sudah tersedia',
          text: [
            'Halo,',
            '',
            'Dosen pembimbing telah menambahkan jadwal bimbingan berkuota yang dapat didaftarkan dalam 7 hari ke depan:',
            details,
            '',
            url ? `Daftar jadwal bimbingan: ${url}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
          html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">${EMAIL_LOGO_HTML}<h2>Jadwal bimbingan terbaru tersedia</h2><p>Dosen pembimbing telah menambahkan jadwal bimbingan berkuota yang dapat didaftarkan dalam 7 hari ke depan:</p><ul>${htmlDetails}</ul>${url ? `<p><a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">Buka Jadwal Bimbingan</a></p>` : ''}</div>`,
        });
      }
    } catch (error) {
      this.logger.warn(
        `Failed to send schedule-availability notification: ${(error as Error).message}`,
      );
    }
  }

  async notifyAdminNewProgress(params: {
    studentName: string;
    nim: string;
    date: string;
    notes: string | null;
  }): Promise<void> {
    const to = process.env.ADMIN_EMAIL?.trim();
    if (!to) return;
    try {
      const from = requiredEnvironment('SMTP_FROM');
      await this.transporter().sendMail({
        from,
        to,
        subject: `Riwayat bimbingan baru dari ${params.studentName}`,
        text: [
          `${params.studentName} (${params.nim}) baru saja mencatat progress bimbingan.`,
          '',
          `Tanggal: ${params.date}`,
          params.notes ? `Catatan mahasiswa: ${params.notes}` : '',
          '',
          'Buka panel admin untuk meninjau dan memberi catatan.',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Riwayat bimbingan baru</h2>
            <p><strong>${escapeHtml(params.studentName)}</strong> (${params.nim}) baru saja mencatat progress bimbingan.</p>
            <p style="margin:4px 0"><strong>Tanggal:</strong> ${params.date}</p>
            ${params.notes ? `<p style="margin:4px 0"><strong>Catatan mahasiswa:</strong> ${escapeHtml(params.notes)}</p>` : ''}
            <p>Buka panel admin untuk meninjau dan memberi catatan.</p>
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send new-progress notification: ${(error as Error).message}`,
      );
    }
  }

  async notifyStudentReviewed(params: {
    to: string;
    studentName: string;
    date: string;
    status: string;
    dosenNotes: string | null;
  }): Promise<void> {
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl();
      await this.transporter().sendMail({
        from,
        to: params.to,
        subject: `Catatan dosen untuk bimbingan ${params.date}`,
        text: [
          `Halo ${params.studentName},`,
          '',
          `Dosen pembimbing telah meninjau progress bimbingan tanggal ${params.date}.`,
          `Status: ${params.status}`,
          params.dosenNotes ? `Catatan dosen: ${params.dosenNotes}` : '',
          '',
          url ? `Buka Dashboard Mahasiswa untuk melihat detailnya: ${url}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Catatan dosen untuk bimbingan kamu</h2>
            <p>Halo ${escapeHtml(params.studentName)},</p>
            <p>Dosen pembimbing telah meninjau progress bimbingan tanggal <strong>${params.date}</strong>.</p>
            <p style="margin:4px 0"><strong>Status:</strong> ${params.status}</p>
            ${params.dosenNotes ? `<p style="margin:4px 0"><strong>Catatan dosen:</strong> ${escapeHtml(params.dosenNotes)}</p>` : ''}
            ${
              url
                ? `<p style="margin:24px 0">
                    <a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">
                      Buka Dashboard Mahasiswa
                    </a>
                  </p>`
                : ''
            }
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send review notification: ${(error as Error).message}`,
      );
    }
  }

  async notifyStudentNoActivity(params: {
    to: string;
    studentName: string;
    weeksSinceImport: number;
  }): Promise<void> {
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl('/dashboard-mahasiswa/jadwal');
      await this.transporter().sendMail({
        from,
        to: params.to,
        subject: 'Pengingat: belum ada bimbingan tercatat',
        text: [
          `Halo ${params.studentName},`,
          '',
          `Sudah ${params.weeksSinceImport} minggu sejak kamu terdaftar sebagai mahasiswa bimbingan, tapi belum ada riwayat bimbingan yang tercatat.`,
          'Segera daftarkan jadwal bimbingan dan temui dosen pembimbing.',
          '',
          url ? `Daftar jadwal bimbingan di sini: ${url}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Belum ada bimbingan tercatat</h2>
            <p>Halo ${escapeHtml(params.studentName)},</p>
            <p>Sudah <strong>${params.weeksSinceImport} minggu</strong> sejak kamu terdaftar sebagai mahasiswa bimbingan, tapi belum ada riwayat bimbingan yang tercatat.</p>
            <p>Segera daftarkan jadwal bimbingan dan temui dosen pembimbing.</p>
            ${
              url
                ? `<p style="margin:24px 0">
                    <a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">
                      Daftar Jadwal Bimbingan
                    </a>
                  </p>`
                : ''
            }
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send no-activity reminder: ${(error as Error).message}`,
      );
    }
  }

  /** H-2: riwayat not yet filled in for today's booking. */
  async notifyStudentFillReminder(params: {
    to: string;
    studentName: string;
    date: string;
    startTime: string;
    endTime: string;
  }): Promise<void> {
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl('/dashboard-mahasiswa/riwayat');
      await this.transporter().sendMail({
        from,
        to: params.to,
        subject: 'Pengingat: isi Riwayat Bimbingan sebelum jadwal kamu',
        text: [
          `Halo ${params.studentName},`,
          '',
          `Jadwal bimbinganmu tanggal ${params.date} pukul ${params.startTime}-${params.endTime} tinggal 2 jam lagi, tapi kamu belum mengisi Riwayat Bimbingan untuk tanggal ini.`,
          'Segera isi sebelum 1 jam sebelum jadwal dimulai — kalau tidak, jadwal ini otomatis dianggap tidak diikuti dan tidak bisa didaftar ulang untuk tanggal yang sama.',
          '',
          url ? `Isi Riwayat Bimbingan di sini: ${url}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Belum mengisi Riwayat Bimbingan</h2>
            <p>Halo ${escapeHtml(params.studentName)},</p>
            <p>Jadwal bimbinganmu tanggal <strong>${params.date}</strong> pukul <strong>${params.startTime}-${params.endTime}</strong> tinggal 2 jam lagi, tapi kamu belum mengisi Riwayat Bimbingan untuk tanggal ini.</p>
            <p>Segera isi sebelum <strong>1 jam sebelum jadwal dimulai</strong> — kalau tidak, jadwal ini otomatis dianggap tidak diikuti dan tidak bisa didaftar ulang untuk tanggal yang sama.</p>
            ${
              url
                ? `<p style="margin:24px 0">
                    <a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">
                      Isi Riwayat Bimbingan
                    </a>
                  </p>`
                : ''
            }
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send fill-riwayat reminder: ${(error as Error).message}`,
      );
    }
  }

  /** H-1: riwayat already filled in — a heads-up that the session is close,
   * with the day, room, and the chapter to bring so it's actionable rather
   * than just a "see you soon". */
  async notifyStudentSessionReminder(params: {
    to: string;
    studentName: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string | null;
    nextChapter: string | null;
  }): Promise<void> {
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl('/dashboard-mahasiswa/jadwal');
      const dayLabel = formatDayLabel(params.date);
      await this.transporter().sendMail({
        from,
        to: params.to,
        subject: 'Pengingat: bimbingan kamu dimulai 1 jam lagi',
        text: [
          `Halo ${params.studentName},`,
          '',
          `Jadwal bimbinganmu ${dayLabel} pukul ${params.startTime}-${params.endTime} akan dimulai dalam 1 jam.`,
          params.location ? `Ruangan: ${params.location}` : '',
          params.nextChapter
            ? `Bab yang perlu disiapkan: ${params.nextChapter}`
            : '',
          'Riwayat Bimbingan untuk tanggal ini sudah kamu isi — sampai jumpa di sesi bimbingan!',
          '',
          url ? `Lihat jadwalmu: ${url}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Bimbingan kamu dimulai 1 jam lagi</h2>
            <p>Halo ${escapeHtml(params.studentName)},</p>
            <p>Jadwal bimbinganmu <strong>${dayLabel}</strong> pukul <strong>${params.startTime}-${params.endTime}</strong> akan dimulai dalam 1 jam.</p>
            ${params.location ? `<p style="margin:4px 0"><strong>Ruangan:</strong> ${escapeHtml(params.location)}</p>` : ''}
            ${params.nextChapter ? `<p style="margin:4px 0"><strong>Bab yang perlu disiapkan:</strong> ${escapeHtml(params.nextChapter)}</p>` : ''}
            <p>Riwayat Bimbingan untuk tanggal ini sudah kamu isi — sampai jumpa di sesi bimbingan!</p>
            ${
              url
                ? `<p style="margin:24px 0">
                    <a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">
                      Lihat Jadwal
                    </a>
                  </p>`
                : ''
            }
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send session reminder: ${(error as Error).message}`,
      );
    }
  }

  /** Sent once cancelOverdueNoShowBookings marks a booking as a no-show —
   * the student never submitted Riwayat Bimbingan by the deadline (1 hour
   * before the session), so the booking is void and the slot is freed up
   * for someone else. */
  async notifyStudentBookingCancelled(params: {
    to: string;
    studentName: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string | null;
  }): Promise<void> {
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl('/dashboard-mahasiswa/jadwal');
      const dayLabel = formatDayLabel(params.date);
      await this.transporter().sendMail({
        from,
        to: params.to,
        subject: 'Jadwal bimbingan dibatalkan otomatis',
        text: [
          `Halo ${params.studentName},`,
          '',
          'Kamu tidak submit Riwayat Bimbingan sampai batas waktu yang ditentukan (1 jam sebelum jadwal dimulai), jadi kamu tidak terdaftar lagi untuk bimbingan di jadwal berikut:',
          '',
          `Hari/Tanggal: ${dayLabel}`,
          `Waktu: ${params.startTime}-${params.endTime}`,
          params.location ? `Ruangan: ${params.location}` : '',
          '',
          'Silakan daftar ulang untuk jadwal bimbingan lain yang masih tersedia.',
          url ? `Daftar jadwal bimbingan di sini: ${url}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Jadwal bimbingan dibatalkan otomatis</h2>
            <p>Halo ${escapeHtml(params.studentName)},</p>
            <p>Kamu tidak submit Riwayat Bimbingan sampai batas waktu yang ditentukan (1 jam sebelum jadwal dimulai), jadi kamu <strong>tidak terdaftar lagi</strong> untuk bimbingan di jadwal berikut:</p>
            <p style="margin:4px 0"><strong>Hari/Tanggal:</strong> ${dayLabel}</p>
            <p style="margin:4px 0"><strong>Waktu:</strong> ${params.startTime}-${params.endTime}</p>
            ${params.location ? `<p style="margin:4px 0"><strong>Ruangan:</strong> ${escapeHtml(params.location)}</p>` : ''}
            <p>Silakan daftar ulang untuk jadwal bimbingan lain yang masih tersedia.</p>
            ${
              url
                ? `<p style="margin:24px 0">
                    <a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">
                      Daftar Jadwal Bimbingan
                    </a>
                  </p>`
                : ''
            }
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send booking-cancelled notification: ${(error as Error).message}`,
      );
    }
  }

  async notifyStudentLateFillGranted(params: {
    to: string;
    studentName: string;
    date: string;
    startTime: string;
    endTime: string;
    until: Date;
    note: string | null;
  }): Promise<void> {
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl('/dashboard-mahasiswa/riwayat');
      const dayLabel = formatDayLabel(params.date);
      const untilLabel = new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: 'Asia/Jakarta',
      }).format(params.until);
      await this.transporter().sendMail({
        from,
        to: params.to,
        subject: 'Dosen membuka kembali pengisian riwayat bimbingan',
        text: [
          `Halo ${params.studentName},`,
          '',
          `Dosen pembimbing memberi kelonggaran satu kali untuk melengkapi riwayat bimbingan pada ${dayLabel} (${params.startTime}-${params.endTime}).`,
          '',
          `Batas waktu: ${untilLabel} WIB (24 jam sejak kelonggaran diberikan).`,
          'Setelah batas itu lewat, riwayat tidak bisa diisi atau dilengkapi lagi dan tanggal tersebut dianggap tidak ada bimbingan.',
          params.note ? `Catatan dosen: ${params.note}` : '',
          '',
          url ? `Lengkapi riwayat di sini: ${url}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Pengisian riwayat dibuka kembali</h2>
            <p>Halo ${escapeHtml(params.studentName)},</p>
            <p>Dosen pembimbing memberi <strong>kelonggaran satu kali</strong> untuk melengkapi riwayat bimbingan pada <strong>${escapeHtml(dayLabel)}</strong> (${params.startTime}-${params.endTime}).</p>
            <p style="margin:4px 0"><strong>Batas waktu:</strong> ${escapeHtml(untilLabel)} WIB (24 jam sejak kelonggaran diberikan)</p>
            <p>Setelah batas itu lewat, riwayat tidak bisa diisi atau dilengkapi lagi dan tanggal tersebut dianggap tidak ada bimbingan.</p>
            ${params.note ? `<p><strong>Catatan dosen:</strong> ${escapeHtml(params.note)}</p>` : ''}
            ${
              url
                ? `<p style="margin:24px 0">
                    <a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">
                      Lengkapi Riwayat
                    </a>
                  </p>`
                : ''
            }
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send late-fill notification: ${(error as Error).message}`,
      );
    }
  }

  async notifyAdminMissingQuota(params: {
    date: string;
    activities: { title: string; startTime: string; endTime: string }[];
  }): Promise<void> {
    const to = process.env.ADMIN_EMAIL?.trim();
    if (!to) return;
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl('/admin-ifa/schedule?category=Bimbingan');
      const list = params.activities.map(
        (activity) =>
          `- ${activity.title} (${activity.startTime}-${activity.endTime})`,
      );
      const listHtml = params.activities
        .map(
          (activity) =>
            `<li>${escapeHtml(activity.title)} (${activity.startTime}-${activity.endTime})</li>`,
        )
        .join('');
      await this.transporter().sendMail({
        from,
        to,
        subject: `Kuota bimbingan belum diatur untuk ${params.date} (H-2)`,
        text: [
          `Jadwal bimbingan tanggal ${params.date} (2 hari lagi) masih belum ada kuota:`,
          '',
          ...list,
          '',
          'Mahasiswa belum bisa mendaftar sampai kuota diatur. Segera atur kuotanya.',
          url ? `Atur di sini: ${url}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Kuota bimbingan belum diatur</h2>
            <p>Jadwal bimbingan tanggal <strong>${params.date}</strong> (2 hari lagi) masih belum ada kuota:</p>
            <ul>${listHtml}</ul>
            <p>Mahasiswa belum bisa mendaftar sampai kuota diatur. Segera atur kuotanya.</p>
            ${
              url
                ? `<p style="margin:24px 0">
                    <a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">
                      Atur Kuota Bimbingan
                    </a>
                  </p>`
                : ''
            }
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send missing-quota reminder: ${(error as Error).message}`,
      );
    }
  }

  async notifyAdminNewRegistrationRequest(params: {
    nim: string;
    name: string;
    email: string;
    thesisTitle: string;
  }): Promise<void> {
    const to = process.env.ADMIN_EMAIL?.trim();
    if (!to) return;
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl('/admin-ifa/bimbingan/permintaan');
      await this.transporter().sendMail({
        from,
        to,
        subject: `Permintaan pendaftaran bimbingan baru: ${params.name}`,
        text: [
          `${params.name} (${params.nim}, ${params.email}) mengajukan pendaftaran sebagai mahasiswa bimbingan.`,
          '',
          `Judul TA: ${params.thesisTitle}`,
          '',
          'Buka panel admin untuk menyetujui atau menolak permintaan ini.',
          url ? url : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Permintaan pendaftaran bimbingan baru</h2>
            <p><strong>${escapeHtml(params.name)}</strong> (${escapeHtml(params.nim)}, ${escapeHtml(params.email)}) mengajukan pendaftaran sebagai mahasiswa bimbingan.</p>
            <p style="margin:4px 0"><strong>Judul TA:</strong> ${escapeHtml(params.thesisTitle)}</p>
            ${
              url
                ? `<p style="margin:24px 0"><a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">Tinjau Permintaan</a></p>`
                : ''
            }
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send new-registration-request notification: ${(error as Error).message}`,
      );
    }
  }

  async notifyStudentRequestApproved(params: {
    to: string;
    studentName: string;
  }): Promise<void> {
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl();
      await this.transporter().sendMail({
        from,
        to: params.to,
        subject: 'Pendaftaran bimbingan kamu disetujui',
        text: [
          `Halo ${params.studentName},`,
          '',
          'Permintaan pendaftaranmu sebagai mahasiswa bimbingan telah disetujui dosen pembimbing.',
          'Kamu sekarang bisa login ke Dashboard Mahasiswa menggunakan akun Gmail ITERA kamu.',
          '',
          url ? `Login di sini: ${url}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Pendaftaran bimbingan kamu disetujui</h2>
            <p>Halo ${escapeHtml(params.studentName)},</p>
            <p>Permintaan pendaftaranmu sebagai mahasiswa bimbingan telah <strong>disetujui</strong> dosen pembimbing.</p>
            <p>Kamu sekarang bisa login ke Dashboard Mahasiswa menggunakan akun Gmail ITERA kamu.</p>
            ${
              url
                ? `<p style="margin:24px 0"><a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">Login Sekarang</a></p>`
                : ''
            }
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send request-approved notification: ${(error as Error).message}`,
      );
    }
  }

  async notifyStudentRequestRejected(params: {
    to: string;
    studentName: string;
    reason: string | null;
  }): Promise<void> {
    try {
      const from = requiredEnvironment('SMTP_FROM');
      await this.transporter().sendMail({
        from,
        to: params.to,
        subject: 'Pendaftaran bimbingan kamu belum dapat diproses',
        text: [
          `Halo ${params.studentName},`,
          '',
          'Permintaan pendaftaranmu sebagai mahasiswa bimbingan belum dapat disetujui oleh dosen pembimbing.',
          params.reason ? `Catatan: ${params.reason}` : '',
          '',
          'Hubungi dosen pembimbing untuk informasi lebih lanjut, atau ajukan kembali setelah data diperbaiki.',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Pendaftaran bimbingan belum dapat diproses</h2>
            <p>Halo ${escapeHtml(params.studentName)},</p>
            <p>Permintaan pendaftaranmu sebagai mahasiswa bimbingan belum dapat disetujui oleh dosen pembimbing.</p>
            ${params.reason ? `<p style="margin:4px 0"><strong>Catatan:</strong> ${escapeHtml(params.reason)}</p>` : ''}
            <p>Hubungi dosen pembimbing untuk informasi lebih lanjut, atau ajukan kembali setelah data diperbaiki.</p>
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send request-rejected notification: ${(error as Error).message}`,
      );
    }
  }

  async notifyAdminNewPlagiarismCheck(params: {
    nim: string;
    name: string;
    email: string;
    driveFolderLink: string;
    examDate: string;
  }): Promise<void> {
    const to = process.env.ADMIN_EMAIL?.trim();
    if (!to) return;
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl('/admin-ifa/bimbingan/plagiarisme');
      await this.transporter().sendMail({
        from,
        to,
        subject: `Pengajuan cek plagiarisme baru: ${params.name}`,
        text: [
          `${params.name} (${params.nim}, ${params.email}) mengajukan cek plagiarisme untuk sidang akhir.`,
          '',
          `Tanggal sidang akhir: ${params.examDate}`,
          `Folder Drive: ${params.driveFolderLink}`,
          '',
          'Buka panel admin untuk meninjau dokumen BAP dan menandai hasil cek.',
          url ? url : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Pengajuan cek plagiarisme baru</h2>
            <p><strong>${escapeHtml(params.name)}</strong> (${escapeHtml(params.nim)}, ${escapeHtml(params.email)}) mengajukan cek plagiarisme untuk sidang akhir.</p>
            <p style="margin:4px 0"><strong>Tanggal sidang akhir:</strong> ${escapeHtml(params.examDate)}</p>
            <p style="margin:4px 0"><strong>Folder Drive:</strong> <a href="${escapeHtml(params.driveFolderLink)}">${escapeHtml(params.driveFolderLink)}</a></p>
            ${
              url
                ? `<p style="margin:24px 0"><a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">Tinjau Pengajuan</a></p>`
                : ''
            }
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send new-plagiarism-check notification: ${(error as Error).message}`,
      );
    }
  }

  async notifyStudentPlagiarismReviewed(params: {
    to: string;
    studentName: string;
    status: string;
    dosenNotes: string | null;
  }): Promise<void> {
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl('/dashboard-mahasiswa/plagiarisme');
      const statusMessage =
        params.status === 'Disetujui'
          ? 'Dokumen BAP dan cek plagiarisme kamu sudah disetujui dosen pembimbing.'
          : params.status === 'Perlu Revisi'
            ? 'Hasil cek plagiarisme menunjukkan similarity yang perlu direvisi. Silakan perbaiki dan unggah ulang dokumen BAP melalui Dashboard Mahasiswa.'
            : `Status pengajuan cek plagiarisme kamu diperbarui menjadi "${params.status}".`;
      await this.transporter().sendMail({
        from,
        to: params.to,
        subject: `Hasil cek plagiarisme kamu: ${params.status}`,
        text: [
          `Halo ${params.studentName},`,
          '',
          statusMessage,
          params.dosenNotes ? `Catatan dosen: ${params.dosenNotes}` : '',
          '',
          url ? `Buka Dashboard Mahasiswa: ${url}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Hasil cek plagiarisme kamu: ${escapeHtml(params.status)}</h2>
            <p>Halo ${escapeHtml(params.studentName)},</p>
            <p>${statusMessage}</p>
            ${params.dosenNotes ? `<p style="margin:4px 0"><strong>Catatan dosen:</strong> ${escapeHtml(params.dosenNotes)}</p>` : ''}
            ${
              url
                ? `<p style="margin:24px 0"><a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">Buka Dashboard Mahasiswa</a></p>`
                : ''
            }
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send plagiarism-reviewed notification: ${(error as Error).message}`,
      );
    }
  }
}
