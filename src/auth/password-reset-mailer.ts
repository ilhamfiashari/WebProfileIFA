import { Injectable } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { EMAIL_LOGO_HTML } from './email-branding';

function requiredEnvironment(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} environment variable is not set`);
  }
  return value;
}

@Injectable()
export class PasswordResetMailer {
  async sendResetLink(recipient: string, resetUrl: string): Promise<void> {
    const host = requiredEnvironment('SMTP_HOST');
    const portValue = requiredEnvironment('SMTP_PORT');
    const username = requiredEnvironment('SMTP_USER');
    const password = requiredEnvironment('SMTP_PASSWORD');
    const from = requiredEnvironment('SMTP_FROM');
    const port = Number(portValue);

    if (!Number.isInteger(port) || port < 1 || port > 65_535) {
      throw new Error('SMTP_PORT must be a valid TCP port');
    }

    const transporter = nodemailer.createTransport({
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

    await transporter.sendMail({
      from,
      to: recipient,
      subject: 'Reset password admin WebProfileIFA',
      text: [
        'Kami menerima permintaan reset password admin WebProfileIFA.',
        '',
        `Buka tautan berikut dalam 30 menit: ${resetUrl}`,
        '',
        'Jika Anda tidak meminta reset password, abaikan email ini.',
      ].join('\n'),
      html: `
        <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
          ${EMAIL_LOGO_HTML}
          <h2 style="margin-bottom:8px">Reset password admin</h2>
          <p>Kami menerima permintaan reset password admin WebProfileIFA.</p>
          <p style="margin:24px 0">
            <a href="${resetUrl}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">
              Atur password baru
            </a>
          </p>
          <p>Tautan ini hanya berlaku selama 30 menit dan hanya dapat digunakan satu kali.</p>
          <p>Jika Anda tidak meminta reset password, abaikan email ini.</p>
        </div>
      `,
    });
  }
}
