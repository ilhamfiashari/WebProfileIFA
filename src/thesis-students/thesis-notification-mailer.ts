import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { EMAIL_LOGO_HTML } from '../auth/email-branding';
import { LOCALES, normalizeLocale } from '../common/i18n';
import { studentEmailCopy } from './student-email-copy';
import { type EmailSpec, renderEmail } from './student-email';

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

  /**
   * Renders and sends one student-facing email. Like every notification here it
   * never throws: a flaky SMTP server must not block a review or a booking.
   */
  private async sendStudentEmail(
    recipients: { to: string } | { bcc: string[] },
    spec: EmailSpec,
    failureLabel: string,
  ): Promise<boolean> {
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const { subject, text, html } = renderEmail(spec);
      await this.transporter().sendMail({
        from,
        // BCC batches keep students from seeing each other's addresses; the
        // visible "to" is the sender itself.
        ...('to' in recipients
          ? { to: recipients.to }
          : { to: from, bcc: recipients.bcc }),
        subject,
        text,
        html,
      });
      return true;
    } catch (error) {
      this.logger.warn(
        `Failed to send ${failureLabel}: ${(error as Error).message}`,
      );
      return false;
    }
  }

  async notifyStudentPerwalianDecision(params: {
    to: string;
    nim: string;
    approved: boolean;
    reason: string | null;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.perwalianDecision(normalizeLocale(params.locale), {
        nim: params.nim,
        approved: params.approved,
        reason: params.reason,
        url: dashboardUrl('/perwalian-mhs-ifa'),
      }),
      'perwalian decision',
    );
  }

  async notifyAdminPerwalianRequest(params: {
    nim: string;
    email: string;
    angkatan: number;
    sks: number | null;
  }): Promise<void> {
    const to = process.env.ADMIN_EMAIL?.trim();
    if (!to) return;
    try {
      const from = requiredEnvironment('SMTP_FROM');
      await this.transporter().sendMail({
        from,
        to,
        subject: `Pengajuan mahasiswa wali baru: ${params.nim}`,
        text: [
          `${params.email} (NIM ${params.nim}) mengajukan diri sebagai mahasiswa wali.`,
          '',
          `Angkatan: ${params.angkatan}`,
          `SKS: ${params.sks ?? 'belum diisi'}`,
          '',
          'Buka panel admin (menu Perwalian) untuk menyetujui atau menolak.',
        ].join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Pengajuan mahasiswa wali baru</h2>
            <p><strong>${escapeHtml(params.email)}</strong> (NIM ${escapeHtml(params.nim)}) mengajukan diri sebagai mahasiswa wali.</p>
            <p style="margin:4px 0"><strong>Angkatan:</strong> ${params.angkatan}</p>
            <p style="margin:4px 0"><strong>SKS:</strong> ${params.sks ?? 'belum diisi'}</p>
            <p>Buka panel admin (menu Perwalian) untuk menyetujui atau menolak.</p>
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send perwalian request notification: ${(error as Error).message}`,
      );
    }
  }

  async notifyStudentRevisionDecided(params: {
    to: string;
    studentName: string;
    date: string;
    approved: boolean;
    dosenNotes: string | null;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.revisionDecided(normalizeLocale(params.locale), {
        name: params.studentName,
        date: params.date,
        approved: params.approved,
        dosenNotes: params.dosenNotes,
        url: dashboardUrl(),
      }),
      'revision decision',
    );
  }

  /** Returns whether the email was actually handed to the SMTP server. */
  async notifyStudentAnnouncement(params: {
    to: string;
    studentName: string;
    title: string;
    body: string;
    urgent: boolean;
    locale?: string | null;
  }): Promise<boolean> {
    return this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.announcement(normalizeLocale(params.locale), {
        name: params.studentName,
        title: params.title,
        body: params.body,
        urgent: params.urgent,
        url: dashboardUrl(),
      }),
      'announcement',
    );
  }

  /** Recipients may prefer different languages, so each language gets its own
   * BCC batches (small, to stay under common SMTP recipient limits). */
  async notifyStudentsScheduleAvailable(params: {
    recipients: { email: string; locale?: string | null }[];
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
    const url = dashboardUrl('/dashboard-mahasiswa/jadwal');
    for (const locale of LOCALES) {
      const emails = params.recipients
        .filter((recipient) => normalizeLocale(recipient.locale) === locale)
        .map((recipient) => recipient.email);
      const spec = studentEmailCopy.scheduleAvailable(locale, {
        activities: params.activities,
        url,
      });
      for (let index = 0; index < emails.length; index += 25) {
        await this.sendStudentEmail(
          { bcc: emails.slice(index, index + 25) },
          spec,
          'schedule-availability notification',
        );
      }
    }
  }

  async notifyStudentReviewed(params: {
    to: string;
    studentName: string;
    date: string;
    status: string;
    dosenNotes: string | null;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.reviewed(normalizeLocale(params.locale), {
        name: params.studentName,
        date: params.date,
        status: params.status,
        dosenNotes: params.dosenNotes,
        url: dashboardUrl(),
      }),
      'review notification',
    );
  }

  async notifyStudentNoActivity(params: {
    to: string;
    studentName: string;
    weeksSinceImport: number;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.noActivity(normalizeLocale(params.locale), {
        name: params.studentName,
        weeks: params.weeksSinceImport,
        url: dashboardUrl('/dashboard-mahasiswa/jadwal'),
      }),
      'no-activity reminder',
    );
  }

  /** H-2: riwayat not yet filled in for today's booking. */
  async notifyStudentFillReminder(params: {
    to: string;
    studentName: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string | null;
    bimbinganMode: string | null;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.fillReminder(normalizeLocale(params.locale), {
        name: params.studentName,
        date: params.date,
        start: params.startTime,
        end: params.endTime,
        location: params.location,
        bimbinganMode: params.bimbinganMode,
        url: dashboardUrl('/dashboard-mahasiswa/riwayat'),
      }),
      'fill-riwayat reminder',
    );
  }

  /** H-1: riwayat already filled in — a heads-up that the session is close,
   * with the day, mode (room or Meet link), and the chapter to bring so
   * it's actionable rather than just a "see you soon". */
  async notifyStudentSessionReminder(params: {
    to: string;
    studentName: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string | null;
    bimbinganMode: string | null;
    nextChapter: string | null;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.sessionReminder(normalizeLocale(params.locale), {
        name: params.studentName,
        date: params.date,
        start: params.startTime,
        end: params.endTime,
        location: params.location,
        bimbinganMode: params.bimbinganMode,
        nextChapter: params.nextChapter,
        url: dashboardUrl('/dashboard-mahasiswa/jadwal'),
      }),
      'session reminder',
    );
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
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.bookingCancelled(normalizeLocale(params.locale), {
        name: params.studentName,
        date: params.date,
        start: params.startTime,
        end: params.endTime,
        location: params.location,
        url: dashboardUrl('/dashboard-mahasiswa/jadwal'),
      }),
      'booking-cancelled notification',
    );
  }

  /** The dosen added this student to a session by hand (outside its quota):
   * they have 24 hours to fill the riwayat or the date counts as no bimbingan. */
  async notifyStudentExtraBooking(params: {
    to: string;
    studentName: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string | null;
    until: Date;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.extraBooking(normalizeLocale(params.locale), {
        name: params.studentName,
        date: params.date,
        start: params.startTime,
        end: params.endTime,
        location: params.location,
        until: params.until,
        url: dashboardUrl('/dashboard-mahasiswa/riwayat'),
      }),
      'extra-booking notification',
    );
  }

  async notifyStudentLateFillGranted(params: {
    to: string;
    studentName: string;
    date: string;
    startTime: string;
    endTime: string;
    until: Date;
    note: string | null;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.lateFillGranted(normalizeLocale(params.locale), {
        name: params.studentName,
        date: params.date,
        start: params.startTime,
        end: params.endTime,
        until: params.until,
        note: params.note,
        url: dashboardUrl('/dashboard-mahasiswa/riwayat'),
      }),
      'late-fill notification',
    );
  }

  async notifyStudentRequestApproved(params: {
    to: string;
    studentName: string;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.requestApproved(normalizeLocale(params.locale), {
        name: params.studentName,
        url: dashboardUrl(),
      }),
      'request-approved notification',
    );
  }

  /** Capstone-only: the invitation letter emailed to a teammate. Both links
   * point at the same token-secured confirmation page (no login required —
   * see respondToBookingInvite() in schedule-activities.service.ts); the
   * `?action=` query only pre-selects which button that page highlights —
   * the actual accept/decline still requires an explicit click there, so
   * merely opening the email link never changes anything by itself. */
  async notifyStudentGroupInvite(params: {
    to: string;
    locale?: string | null;
    inviterName: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string | null;
    token: string;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.groupInviteReceived(normalizeLocale(params.locale), {
        inviterName: params.inviterName,
        date: params.date,
        startTime: params.startTime,
        endTime: params.endTime,
        location: params.location,
        acceptUrl: dashboardUrl(
          `/undangan-bimbingan/${params.token}?action=accept`,
        ),
        declineUrl: dashboardUrl(
          `/undangan-bimbingan/${params.token}?action=decline`,
        ),
      }),
      'group invite',
    );
  }

  /** Tells the inviter once their teammate has accepted/declined. */
  async notifyStudentGroupInviteResponse(params: {
    to: string;
    locale?: string | null;
    teammateName: string;
    accepted: boolean;
    date: string;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.groupInviteResponded(normalizeLocale(params.locale), {
        teammateName: params.teammateName,
        accepted: params.accepted,
        date: params.date,
        url: dashboardUrl('/dashboard-mahasiswa/jadwal'),
      }),
      'group invite response',
    );
  }

  async notifyStudentRequestRejected(params: {
    to: string;
    studentName: string;
    reason: string | null;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.requestRejected(normalizeLocale(params.locale), {
        name: params.studentName,
        reason: params.reason,
      }),
      'request-rejected notification',
    );
  }

  async notifyStudentPlagiarismReviewed(params: {
    to: string;
    studentName: string;
    status: string;
    dosenNotes: string | null;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.plagiarismReviewed(normalizeLocale(params.locale), {
        name: params.studentName,
        status: params.status,
        dosenNotes: params.dosenNotes,
        url: dashboardUrl('/dashboard-mahasiswa/plagiarisme'),
      }),
      'plagiarism-reviewed notification',
    );
  }

  async notifyStudentApprovalLetterReviewed(params: {
    to: string;
    studentName: string;
    type: 'proposal' | 'sidang';
    status: string;
    reviewNote: string | null;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      studentEmailCopy.approvalLetterReviewed(normalizeLocale(params.locale), {
        name: params.studentName,
        type: params.type,
        status: params.status,
        reviewNote: params.reviewNote,
        url: dashboardUrl(
          `/dashboard-mahasiswa/logbook/persetujuan/${params.type}`,
        ),
      }),
      'approval-letter-reviewed notification',
    );
  }

  async notifyAdminNewApprovalLetter(params: {
    nim: string;
    name: string;
    type: 'proposal' | 'sidang';
    submissionNote: string | null;
  }): Promise<void> {
    const to = process.env.ADMIN_EMAIL?.trim();
    if (!to) return;
    const letterName =
      params.type === 'proposal'
        ? 'surat persetujuan seminar proposal'
        : 'surat persetujuan sidang akhir';
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl('/admin-ifa/bimbingan/persetujuan');
      await this.transporter().sendMail({
        from,
        to,
        subject: `Pengajuan ${letterName} baru: ${params.name}`,
        text: [
          `${params.name} (${params.nim}) mengajukan ${letterName}.`,
          '',
          params.submissionNote
            ? `Catatan mahasiswa: ${params.submissionNote}`
            : '',
          'Buka panel admin untuk meninjau dan memvalidasi.',
          url ? url : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Pengajuan ${letterName} baru</h2>
            <p><strong>${escapeHtml(params.name)}</strong> (${escapeHtml(params.nim)}) mengajukan ${letterName}.</p>
            ${params.submissionNote ? `<p style="margin:4px 0"><strong>Catatan mahasiswa:</strong> ${escapeHtml(params.submissionNote)}</p>` : ''}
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
        `Failed to send new-approval-letter notification: ${(error as Error).message}`,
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

  /** Daily sweep reminder: riwayat entries the student filled in more than
   * 24h ago that the dosen still hasn't left a note on. Batched into one
   * email (like notifyAdminMissingQuota) instead of one per entry, since a
   * busy day could otherwise mean several separate emails. */
  async notifyAdminProgressPendingReview(params: {
    entries: {
      studentName: string;
      nim: string;
      date: string;
      notes: string | null;
    }[];
  }): Promise<void> {
    if (params.entries.length === 0) return;
    const to = process.env.ADMIN_EMAIL?.trim();
    if (!to) return;
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const url = dashboardUrl('/admin-ifa/bimbingan/aktivitas');
      const list = params.entries.map(
        (entry) =>
          `- ${entry.studentName} (${entry.nim}), tanggal ${entry.date}${
            entry.notes ? ` — "${entry.notes}"` : ''
          }`,
      );
      const listHtml = params.entries
        .map(
          (entry) =>
            `<li><strong>${escapeHtml(entry.studentName)}</strong> (${escapeHtml(entry.nim)}), tanggal ${escapeHtml(entry.date)}${
              entry.notes ? ` — &ldquo;${escapeHtml(entry.notes)}&rdquo;` : ''
            }</li>`,
        )
        .join('');
      await this.transporter().sendMail({
        from,
        to,
        subject: `${params.entries.length} riwayat bimbingan menunggu catatan lebih dari 24 jam`,
        text: [
          'Riwayat bimbingan berikut sudah diisi mahasiswa lebih dari 24 jam lalu dan belum diberi catatan:',
          '',
          ...list,
          '',
          'Buka panel admin untuk meninjau dan memberi catatan.',
          url ? url : '',
        ]
          .filter(Boolean)
          .join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Riwayat bimbingan menunggu catatan</h2>
            <p>Riwayat bimbingan berikut sudah diisi mahasiswa lebih dari 24 jam lalu dan belum diberi catatan:</p>
            <ul>${listHtml}</ul>
            ${
              url
                ? `<p style="margin:24px 0">
                    <a href="${url}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">
                      Tinjau di Panel Admin
                    </a>
                  </p>`
                : ''
            }
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send progress-pending-review reminder: ${(error as Error).message}`,
      );
    }
  }

  async notifyAdminRevisionRequest(params: {
    studentName: string;
    nim: string;
    date: string;
    reason: string;
  }): Promise<void> {
    const to = process.env.ADMIN_EMAIL?.trim();
    if (!to) return;
    try {
      const from = requiredEnvironment('SMTP_FROM');
      await this.transporter().sendMail({
        from,
        to,
        subject: `Permintaan revisi riwayat dari ${params.studentName}`,
        text: [
          `${params.studentName} (${params.nim}) meminta revisi untuk riwayat bimbingan tanggal ${params.date}.`,
          '',
          `Alasan: ${params.reason}`,
          '',
          'Buka panel admin untuk menyetujui atau menolak.',
        ].join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2 style="margin-bottom:8px">Permintaan revisi riwayat</h2>
            <p><strong>${escapeHtml(params.studentName)}</strong> (${escapeHtml(params.nim)}) meminta revisi untuk riwayat bimbingan tanggal <strong>${escapeHtml(params.date)}</strong>.</p>
            <p style="margin:4px 0"><strong>Alasan:</strong> ${escapeHtml(params.reason)}</p>
            <p>Buka panel admin untuk menyetujui atau menolak.</p>
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send revision-request notification: ${(error as Error).message}`,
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
}
