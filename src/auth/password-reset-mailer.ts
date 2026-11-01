import { Injectable } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { emailHtml } from '../common/email-layout';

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
      html: emailHtml({
        heading: `Reset password admin`,
        body: `          <p>Kami menerima permintaan reset password admin WebProfileIFA.</p>
          <p style="margin:24px 0">
            <a href="${resetUrl}" style="display:inline-block;background:#101828;color:#ffffff;padding:12px 22px;border-radius:10px;font-weight:600;text-decoration:none">
              Atur password baru
            </a>
          </p>
          <p>Tautan ini hanya berlaku selama 30 menit dan hanya dapat digunakan satu kali.</p>
          <p>Jika Anda tidak meminta reset password, abaikan email ini.</p>
        
          `,
      }),
    });
  }
}
