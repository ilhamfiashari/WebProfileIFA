import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { adminEmailCopy } from '../thesis-students/admin-email-copy';
import {
  type EmailSpec,
  renderBilingualEmail,
} from '../thesis-students/student-email';
import type { Locale } from '../common/i18n';
import { OTP_TTL_MS } from './user-account.constants';

function requiredEnvironment(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} environment variable is not set`);
  }
  return value;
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
   * One email carries both languages, so `locale` is accepted but unused.
   */
  async sendVerificationCode(
    recipient: string,
    code: string,
    purpose: 'login' | 'step_up' | 'passphrase_reset',
    audience: 'student' | 'admin' = 'student',
    locale: Locale = 'id',
  ): Promise<void> {
    void locale;
    const minutes = Math.round(OTP_TTL_MS / 60_000);
    const admin = audience === 'admin';
    const product = {
      id: admin ? 'panel admin' : 'Monitoring Bimbingan IFA',
      en: admin ? 'the admin panel' : 'Monitoring Bimbingan IFA',
    };
    const pieces = {
      login: {
        id: {
          subject: `Kode masuk ${code}`,
          heading: 'Kode masuk Anda',
          intro: `Gunakan kode berikut untuk masuk ke ${product.id}:`,
        },
        en: {
          heading: 'Your sign-in code',
          intro: `Use this code to sign in to ${product.en}:`,
        },
      },
      step_up: {
        id: {
          subject: `Kode verifikasi ${code}`,
          heading: 'Kode verifikasi',
          intro:
            'Gunakan kode berikut untuk mengubah pengaturan keamanan akun Anda:',
        },
        en: {
          heading: 'Your verification code',
          intro: 'Use this code to change your account security settings:',
        },
      },
      passphrase_reset: {
        id: {
          subject: `Kode reset passphrase ${code}`,
          heading: 'Kode reset passphrase',
          intro: `Kode berikut dipakai untuk mengatur ulang passphrase akun ${product.id} Anda. Siapa pun yang memegang kode ini dapat mengganti passphrase akun Anda:`,
        },
        en: {
          heading: 'Your passphrase reset code',
          intro: `This code resets the passphrase of your ${product.en} account. Anyone who holds it can change your account passphrase:`,
        },
      },
    }[purpose];
    const id: EmailSpec = {
      subject: pieces.id.subject,
      heading: pieces.id.heading,
      greeting: 'Halo,',
      paragraphs: [pieces.id.intro],
      code,
      closing: [`Kode berlaku ${minutes} menit dan hanya bisa dipakai sekali.`],
    };
    const en: EmailSpec = {
      subject: pieces.id.subject,
      heading: pieces.en.heading,
      greeting: 'Hello,',
      paragraphs: [pieces.en.intro],
      code,
      closing: [
        `The code is valid for ${minutes} minutes and can only be used once.`,
      ],
    };
    const { subject, text, html } = renderBilingualEmail({
      category: 'code',
      id,
      en,
      callout: {
        id: 'Jangan bagikan kode ini kepada siapa pun. Jika Anda tidak sedang melakukan ini, abaikan email ini.',
        en: "Never share this code with anyone. If you aren't doing this, ignore this e-mail.",
      },
    });
    await this.transporter().sendMail({
      from: requiredEnvironment('SMTP_FROM'),
      to: recipient,
      subject,
      text,
      html,
    });
  }

  /**
   * A security alert (new login, repeated failures, a security change). Throws
   * like `sendVerificationCode`; SecurityAlertService catches and logs, since
   * an alert must never break the action that triggered it.
   */
  async sendSecurityAlert(
    to: string,
    email: {
      id: EmailSpec;
      en: EmailSpec;
      callout?: { id: string; en: string };
      footerReason?: { id: string; en: string };
    },
  ): Promise<void> {
    const { subject, text, html } = renderBilingualEmail({
      category: 'security',
      ...email,
    });
    await this.transporter().sendMail({
      from: requiredEnvironment('SMTP_FROM'),
      to,
      subject,
      text,
      html,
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
      const { subject, text, html } = renderBilingualEmail({
        category: 'admin',
        id: adminEmailCopy.accountDeletionRequest('id', params),
        en: adminEmailCopy.accountDeletionRequest('en', params),
      });
      await this.transporter().sendMail({
        from: requiredEnvironment('SMTP_FROM'),
        to,
        subject,
        text,
        html,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send deletion-request notification: ${(error as Error).message}`,
      );
    }
  }
}
