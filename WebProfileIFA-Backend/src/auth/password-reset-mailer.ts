import { Injectable } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { renderBilingualEmail } from '../thesis-students/student-email';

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

    const { subject, text, html } = renderBilingualEmail({
      category: 'security',
      id: {
        subject: 'Reset password admin WebProfileIFA',
        heading: 'Atur ulang password',
        greeting: 'Halo,',
        paragraphs: [
          'Kami menerima permintaan reset password admin WebProfileIFA.',
          'Tautan ini hanya berlaku selama 30 menit dan hanya dapat digunakan satu kali.',
        ],
        cta: { label: 'Atur password baru', url: resetUrl },
        textLink: `Buka tautan berikut dalam 30 menit: ${resetUrl}`,
      },
      en: {
        subject: 'Reset the WebProfileIFA admin password',
        heading: 'Reset your password',
        greeting: 'Hello,',
        paragraphs: [
          'We received a request to reset the WebProfileIFA admin password.',
          'This link is valid for 30 minutes and can only be used once.',
        ],
        cta: { label: 'Set a new password', url: resetUrl },
        textLink: `Open this link within 30 minutes: ${resetUrl}`,
      },
      callout: {
        id: 'Jika Anda tidak meminta ini, abaikan email ini; password Anda tidak berubah.',
        en: "If you didn't ask for this, ignore this e-mail; your password stays the same.",
      },
    });

    await transporter.sendMail({ from, to: recipient, subject, text, html });
  }
}
