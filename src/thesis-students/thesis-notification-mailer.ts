import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';
import type { EmailCategory } from '../common/email-layout';
import type { Locale } from '../common/i18n';
import type { SeatMode } from '../schedule-activities/hybrid';
import { adminEmailCopy } from './admin-email-copy';
import { studentEmailCopy } from './student-email-copy';
import { type EmailSpec, renderBilingualEmail } from './student-email';

/** The same email built in both languages: one email carries the Indonesian text with its English twin beneath it. */
function bilingual(build: (locale: Locale) => EmailSpec): {
  id: EmailSpec;
  en: EmailSpec;
} {
  return { id: build('id'), en: build('en') };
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
   * Renders and sends one email: Indonesian first, its English twin beneath, in the shared template. Like every notification
   * here it never throws: a flaky SMTP server must not block a review or a booking. `ThesisStudent.locale` no longer picks
   * the language of an email, so the `locale` parameters of the `notify*` methods are accepted but unused.
   */
  private async sendStudentEmail(
    recipients: { to: string } | { bcc: string[] },
    email: { category: EmailCategory; pair: { id: EmailSpec; en: EmailSpec } },
    failureLabel: string,
  ): Promise<boolean> {
    try {
      const from = requiredEnvironment('SMTP_FROM');
      const { subject, text, html } = renderBilingualEmail({
        category: email.category,
        ...email.pair,
      });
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

  /** The same for the notifications to the admin: nothing is sent when ADMIN_EMAIL is not set. */
  private async sendAdminEmail(
    pair: { id: EmailSpec; en: EmailSpec },
    failureLabel: string,
  ): Promise<void> {
    const to = process.env.ADMIN_EMAIL?.trim();
    if (!to) return;
    await this.sendStudentEmail(
      { to },
      { category: 'admin', pair },
      failureLabel,
    );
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
      {
        category: 'perwalian',
        pair: bilingual((locale) =>
          studentEmailCopy.perwalianDecision(locale, {
            nim: params.nim,
            approved: params.approved,
            reason: params.reason,
            url: dashboardUrl('/perwalian-mhs-ifa'),
          }),
        ),
      },
      'perwalian decision',
    );
  }

  async notifyAdminPerwalianRequest(params: {
    nim: string;
    email: string;
    angkatan: number;
    sks: number | null;
  }): Promise<void> {
    await this.sendAdminEmail(
      bilingual((locale) => adminEmailCopy.perwalianRequest(locale, params)),
      'perwalian request notification',
    );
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
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.revisionDecided(locale, {
            name: params.studentName,
            date: params.date,
            approved: params.approved,
            dosenNotes: params.dosenNotes,
            url: dashboardUrl(),
          }),
        ),
      },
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
      {
        category: 'announcement',
        pair: bilingual((locale) =>
          studentEmailCopy.announcement(locale, {
            name: params.studentName,
            title: params.title,
            body: params.body,
            urgent: params.urgent,
            url: dashboardUrl(),
          }),
        ),
      },
      'announcement',
    );
  }

  async notifyStudentsScheduleAvailable(params: {
    recipients: { email: string; locale?: string | null }[];
    activities: {
      title: string;
      date: string;
      startTime: string;
      endTime: string;
      location: string | null;
      quota: number;
      // Hybrid sessions only: the separate Async quota (null otherwise).
      asyncQuota: number | null;
      fillDeadlineHours?: number;
    }[];
  }): Promise<void> {
    if (params.recipients.length === 0 || params.activities.length === 0)
      return;
    const url = dashboardUrl('/dashboard-mahasiswa/jadwal');
    const email = {
      category: 'bimbingan' as const,
      pair: bilingual((locale) =>
        studentEmailCopy.scheduleAvailable(locale, {
          activities: params.activities,
          url,
        }),
      ),
    };
    // One email for everyone (each language is in it); small BCC batches stay under common SMTP recipient limits.
    const emails = params.recipients.map((recipient) => recipient.email);
    for (let index = 0; index < emails.length; index += 25) {
      await this.sendStudentEmail(
        { bcc: emails.slice(index, index + 25) },
        email,
        'schedule-availability notification',
      );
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
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.reviewed(locale, {
            name: params.studentName,
            date: params.date,
            status: params.status,
            dosenNotes: params.dosenNotes,
            url: dashboardUrl(),
          }),
        ),
      },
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
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.noActivity(locale, {
            name: params.studentName,
            weeks: params.weeksSinceImport,
            url: dashboardUrl('/dashboard-mahasiswa/jadwal'),
          }),
        ),
      },
      'no-activity reminder',
    );
  }

  /** Riwayat not yet filled in before the session's configured deadline. */
  async notifyStudentFillReminder(params: {
    to: string;
    studentName: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string | null;
    bimbinganMode: string | null;
    /** 48 hours before the session (`first`) or 27 hours before (`second`). */
    stage: 'first' | 'second';
    /** When the riwayat is due. */
    deadline: Date;
    fillDeadlineHours?: number;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.fillReminder(locale, {
            name: params.studentName,
            date: params.date,
            start: params.startTime,
            end: params.endTime,
            location: params.location,
            bimbinganMode: params.bimbinganMode,
            stage: params.stage,
            deadline: params.deadline,
            fillDeadlineHours: params.fillDeadlineHours,
            url: dashboardUrl('/dashboard-mahasiswa/riwayat'),
          }),
        ),
      },
      'fill-riwayat reminder',
    );
  }

  /** The student's bimbingan booking was blocked after a session was cancelled
   * for a missing riwayat: for a few days, or until the dosen lifts it. */
  async notifyStudentBimbinganBlocked(params: {
    to: string;
    studentName: string;
    date: string;
    kind: 'temporary' | 'permanent';
    until: Date | null;
    fillDeadlineHours?: number;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.bimbinganBlocked(locale, {
            name: params.studentName,
            date: params.date,
            kind: params.kind,
            until: params.until,
            fillDeadlineHours: params.fillDeadlineHours,
            url: dashboardUrl('/dashboard-mahasiswa/jadwal'),
          }),
        ),
      },
      'bimbingan-blocked notification',
    );
  }

  /** The dosen lifted a bimbingan block. */
  async notifyStudentBimbinganUnblocked(params: {
    to: string;
    studentName: string;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.bimbinganUnblocked(locale, {
            name: params.studentName,
            url: dashboardUrl('/dashboard-mahasiswa/jadwal'),
          }),
        ),
      },
      'bimbingan-unblocked notification',
    );
  }

  /** Post-fill session reminder: riwayat already filled in — a heads-up that
   * the session is close (at the configured H-N hours), with the day, mode
   * (room or Meet link), and the chapter to bring so it's actionable. */
  async notifyStudentSessionReminder(params: {
    to: string;
    studentName: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string | null;
    bimbinganMode: string | null;
    nextChapter: string | null;
    hoursBefore?: number;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.sessionReminder(locale, {
            name: params.studentName,
            date: params.date,
            start: params.startTime,
            end: params.endTime,
            location: params.location,
            bimbinganMode: params.bimbinganMode,
            nextChapter: params.nextChapter,
            hoursBefore: params.hoursBefore,
            url: dashboardUrl('/dashboard-mahasiswa/jadwal'),
          }),
        ),
      },
      'session reminder',
    );
  }

  /** Sent once cancelOverdueNoShowBookings marks a booking as a no-show —
   * the student never submitted Riwayat Bimbingan by the deadline, so the
   * booking is void and the slot is freed up for someone else. */
  async notifyStudentBookingCancelled(params: {
    to: string;
    studentName: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string | null;
    fillDeadlineHours?: number;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.bookingCancelled(locale, {
            name: params.studentName,
            date: params.date,
            start: params.startTime,
            end: params.endTime,
            location: params.location,
            fillDeadlineHours: params.fillDeadlineHours,
            url: dashboardUrl('/dashboard-mahasiswa/jadwal'),
          }),
        ),
      },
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
    /** The booking's effective mode (see effectiveBookingMode). */
    bimbinganMode: string | null;
    until: Date;
    /** The session had already ended: an attendance recorded afterwards. */
    past?: boolean;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.extraBooking(locale, {
            past: params.past,
            name: params.studentName,
            date: params.date,
            start: params.startTime,
            end: params.endTime,
            location: params.location,
            bimbinganMode: params.bimbinganMode,
            until: params.until,
            url: dashboardUrl('/dashboard-mahasiswa/riwayat'),
          }),
        ),
      },
      'extra-booking notification',
    );
  }

  /** The student moved their own hybrid booking between Sync Luring and
   * Async. `fromMode`/`toMode` (not from/to) because `to` is the recipient. */
  async notifyStudentSeatModeChanged(params: {
    to: string;
    studentName: string;
    date: string;
    startTime: string;
    endTime: string;
    fromMode: SeatMode;
    toMode: SeatMode;
    location: string | null;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.seatModeChanged(locale, {
            name: params.studentName,
            date: params.date,
            start: params.startTime,
            end: params.endTime,
            fromMode: params.fromMode,
            toMode: params.toMode,
            location: params.location,
            url: dashboardUrl('/dashboard-mahasiswa/jadwal'),
          }),
        ),
      },
      'seat-mode-changed notification',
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
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.lateFillGranted(locale, {
            name: params.studentName,
            date: params.date,
            start: params.startTime,
            end: params.endTime,
            until: params.until,
            note: params.note,
            url: dashboardUrl('/dashboard-mahasiswa/riwayat'),
          }),
        ),
      },
      'late-fill notification',
    );
  }

  /** The dosen reopened one riwayat entry for 24 hours ("Buka edit 24 jam"). */
  async notifyStudentProgressReopened(params: {
    to: string;
    studentName: string;
    date: string;
    until: Date;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.progressReopened(locale, {
            name: params.studentName,
            date: params.date,
            until: params.until,
            url: dashboardUrl('/dashboard-mahasiswa/riwayat'),
          }),
        ),
      },
      'progress-reopened notification',
    );
  }

  async notifyStudentRequestApproved(params: {
    to: string;
    studentName: string;
    locale?: string | null;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.requestApproved(locale, {
            name: params.studentName,
            url: dashboardUrl(),
          }),
        ),
      },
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
    /** The host seat's effective mode (see effectiveBookingMode). */
    bimbinganMode: string | null;
    token: string;
  }): Promise<void> {
    await this.sendStudentEmail(
      { to: params.to },
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.groupInviteReceived(locale, {
            inviterName: params.inviterName,
            date: params.date,
            startTime: params.startTime,
            endTime: params.endTime,
            location: params.location,
            bimbinganMode: params.bimbinganMode,
            acceptUrl: dashboardUrl(
              `/undangan-bimbingan/${params.token}?action=accept`,
            ),
            declineUrl: dashboardUrl(
              `/undangan-bimbingan/${params.token}?action=decline`,
            ),
          }),
        ),
      },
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
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.groupInviteResponded(locale, {
            teammateName: params.teammateName,
            accepted: params.accepted,
            date: params.date,
            url: dashboardUrl('/dashboard-mahasiswa/jadwal'),
          }),
        ),
      },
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
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.requestRejected(locale, {
            name: params.studentName,
            reason: params.reason,
          }),
        ),
      },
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
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.plagiarismReviewed(locale, {
            name: params.studentName,
            status: params.status,
            dosenNotes: params.dosenNotes,
            url: dashboardUrl('/dashboard-mahasiswa/plagiarisme'),
          }),
        ),
      },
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
      {
        category: 'bimbingan',
        pair: bilingual((locale) =>
          studentEmailCopy.approvalLetterReviewed(locale, {
            name: params.studentName,
            type: params.type,
            status: params.status,
            reviewNote: params.reviewNote,
            url: dashboardUrl(
              `/dashboard-mahasiswa/logbook/persetujuan/${params.type}`,
            ),
          }),
        ),
      },
      'approval-letter-reviewed notification',
    );
  }

  async notifyAdminNewApprovalLetter(params: {
    nim: string;
    name: string;
    type: 'proposal' | 'sidang';
    submissionNote: string | null;
  }): Promise<void> {
    await this.sendAdminEmail(
      bilingual((locale) =>
        adminEmailCopy.newApprovalLetter(locale, {
          ...params,
          url: dashboardUrl('/admin-ifa/bimbingan/persetujuan'),
        }),
      ),
      'new-approval-letter notification',
    );
  }

  async notifyAdminNewProgress(params: {
    studentName: string;
    nim: string;
    date: string;
    notes: string | null;
  }): Promise<void> {
    await this.sendAdminEmail(
      bilingual((locale) => adminEmailCopy.newProgress(locale, params)),
      'new-progress notification',
    );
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
    await this.sendAdminEmail(
      bilingual((locale) =>
        adminEmailCopy.progressPendingReview(locale, {
          entries: params.entries,
          url: dashboardUrl('/admin-ifa/bimbingan/aktivitas'),
        }),
      ),
      'progress-pending-review reminder',
    );
  }

  async notifyAdminRevisionRequest(params: {
    studentName: string;
    nim: string;
    date: string;
    reason: string;
  }): Promise<void> {
    await this.sendAdminEmail(
      bilingual((locale) => adminEmailCopy.revisionRequest(locale, params)),
      'revision-request notification',
    );
  }

  async notifyAdminSeatModeChanged(params: {
    studentName: string;
    nim: string;
    date: string;
    startTime: string;
    endTime: string;
    fromMode: SeatMode;
    toMode: SeatMode;
    remaining: { luring: number | null; async: number | null };
  }): Promise<void> {
    await this.sendAdminEmail(
      bilingual((locale) =>
        adminEmailCopy.seatModeChanged(locale, {
          ...params,
          url: dashboardUrl('/admin-ifa/schedule?category=Bimbingan'),
        }),
      ),
      'seat-mode-changed admin notification',
    );
  }

  async notifyAdminMissingQuota(params: {
    date: string;
    activities: { title: string; startTime: string; endTime: string }[];
  }): Promise<void> {
    await this.sendAdminEmail(
      bilingual((locale) =>
        adminEmailCopy.missingQuota(locale, {
          ...params,
          url: dashboardUrl('/admin-ifa/schedule?category=Bimbingan'),
        }),
      ),
      'missing-quota reminder',
    );
  }

  async notifyAdminNewRegistrationRequest(params: {
    nim: string;
    name: string;
    email: string;
    thesisTitle: string;
  }): Promise<void> {
    await this.sendAdminEmail(
      bilingual((locale) =>
        adminEmailCopy.newRegistrationRequest(locale, {
          ...params,
          url: dashboardUrl('/admin-ifa/bimbingan/permintaan'),
        }),
      ),
      'new-registration-request notification',
    );
  }

  async notifyAdminNewPlagiarismCheck(params: {
    nim: string;
    name: string;
    email: string;
    driveFolderLink: string;
    examDate: string;
  }): Promise<void> {
    await this.sendAdminEmail(
      bilingual((locale) =>
        adminEmailCopy.newPlagiarismCheck(locale, {
          ...params,
          url: dashboardUrl('/admin-ifa/bimbingan/plagiarisme'),
        }),
      ),
      'new-plagiarism-check notification',
    );
  }
}
