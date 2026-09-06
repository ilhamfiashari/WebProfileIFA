import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';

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
            <h2 style="margin-bottom:8px">Riwayat bimbingan baru</h2>
            <p><strong>${params.studentName}</strong> (${params.nim}) baru saja mencatat progress bimbingan.</p>
            <p style="margin:4px 0"><strong>Tanggal:</strong> ${params.date}</p>
            ${params.notes ? `<p style="margin:4px 0"><strong>Catatan mahasiswa:</strong> ${params.notes}</p>` : ''}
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
            <h2 style="margin-bottom:8px">Catatan dosen untuk bimbingan kamu</h2>
            <p>Halo ${params.studentName},</p>
            <p>Dosen pembimbing telah meninjau progress bimbingan tanggal <strong>${params.date}</strong>.</p>
            <p style="margin:4px 0"><strong>Status:</strong> ${params.status}</p>
            ${params.dosenNotes ? `<p style="margin:4px 0"><strong>Catatan dosen:</strong> ${params.dosenNotes}</p>` : ''}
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
            <h2 style="margin-bottom:8px">Belum ada bimbingan tercatat</h2>
            <p>Halo ${params.studentName},</p>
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
            `<li>${activity.title} (${activity.startTime}-${activity.endTime})</li>`,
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
}
