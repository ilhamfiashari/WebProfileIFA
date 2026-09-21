import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { EMAIL_LOGO_HTML } from '../auth/email-branding';
import type { Locale } from '../common/i18n';
import { OTP_TTL_MS } from './user-account.constants';

function requiredEnvironment(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} environment variable is not set`);
  }
  return value;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Injectable()
export class UserAccountMailer {
  private readonly logger = new Logger(UserAccountMailer.name);

  private transporter() {
    const port = Number(requiredEnvironment('SMTP_PORT'));
    return nodemailer.createTransport({
      host: requiredEnvironment('SMTP_HOST'),
      port,
      secure: process.env.SMTP_SECURE === 'true' || port === 465,
      auth: {
        user: requiredEnvironment('SMTP_USER'),
        pass: requiredEnvironment('SMTP_PASSWORD'),
      },
      tls: { minVersion: 'TLSv1.2' },
      disableFileAccess: true,
      disableUrlAccess: true,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }

  /**
   * Unlike the bimbingan notification mailer this one throws: a login code
   * that never arrived must surface as an error, not a silent success.
   */
  async sendVerificationCode(
    recipient: string,
    code: string,
    purpose: 'login' | 'step_up',
    audience: 'student' | 'admin' = 'student',
    locale: Locale = 'id',
  ): Promise<void> {
    const minutes = Math.round(OTP_TTL_MS / 60_000);
    const en = locale === 'en';
    const product =
      audience === 'admin'
        ? en
          ? 'the admin panel'
          : 'panel admin'
        : 'Monitoring Bimbingan IFA';
    const reason =
      purpose === 'login'
        ? en
          ? `sign in to ${product}`
          : `masuk ke ${product}`
        : en
          ? 'change your account security settings'
          : 'mengubah pengaturan keamanan akun Anda';
    const copy = en
      ? {
          subject: `Verification code ${code}`,
          heading: 'Verification code',
          intro: `Use this code to ${reason}:`,
          validity: `The code is valid for ${minutes} minutes and can only be used once. Do not share it with anyone.`,
          ignore:
            "If you weren't trying to sign in or change settings, ignore this email and consider changing your Google account password.",
        }
      : {
          subject: `Kode verifikasi ${code}`,
          heading: 'Kode verifikasi',
          intro: `Gunakan kode berikut untuk ${reason}:`,
          validity: `Kode berlaku ${minutes} menit dan hanya bisa dipakai sekali. Jangan bagikan kode ini kepada siapa pun.`,
          ignore:
            'Jika Anda tidak sedang mencoba masuk atau mengubah pengaturan, abaikan email ini dan pertimbangkan mengganti password akun Google Anda.',
        };
    await this.transporter().sendMail({
      from: requiredEnvironment('SMTP_FROM'),
      to: recipient,
      subject: copy.subject,
      text: [
        copy.intro.replace(/:$/, `: ${code}`),
        '',
        copy.validity,
        copy.ignore,
      ].join('\n'),
      html: `
        <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
          ${EMAIL_LOGO_HTML}
          <h2 style="margin-bottom:8px">${copy.heading}</h2>
          <p>${copy.intro}</p>
          <p style="font-size:32px;letter-spacing:8px;font-weight:700;margin:20px 0">${escapeHtml(code)}</p>
          <p>${copy.validity}</p>
          <p>${copy.ignore}</p>
        </div>
      `,
    });
  }

  /** Best-effort, like the other admin notifications. */
  async notifyAdminAccountDeletionRequest(params: {
    name: string;
    nim: string;
    email: string;
    reason: string | null;
  }): Promise<void> {
    const to = process.env.ADMIN_EMAIL?.trim();
    if (!to) return;
    try {
      await this.transporter().sendMail({
        from: requiredEnvironment('SMTP_FROM'),
        to,
        subject: `Permintaan hapus akun: ${params.name}`,
        text: [
          `${params.name} (NIM ${params.nim}, ${params.email}) meminta penghapusan akun.`,
          params.reason ? `Alasan: ${params.reason}` : 'Tanpa alasan tertulis.',
          '',
          'Data bimbingan tidak dihapus otomatis. Tinjau lalu proses permintaan ini.',
        ].join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
            ${EMAIL_LOGO_HTML}
            <h2>Permintaan hapus akun</h2>
            <p><strong>${escapeHtml(params.name)}</strong> (NIM ${escapeHtml(params.nim)}, ${escapeHtml(params.email)}) meminta penghapusan akun.</p>
            <p>${params.reason ? `Alasan: ${escapeHtml(params.reason)}` : 'Tanpa alasan tertulis.'}</p>
            <p>Data bimbingan tidak dihapus otomatis. Tinjau lalu proses permintaan ini.</p>
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send deletion-request notification: ${(error as Error).message}`,
      );
    }
  }
}
