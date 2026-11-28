import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { renderBilingualEmail } from '../thesis-students/student-email';

@Injectable()
export class BlogNewsletterMailer {
  private readonly logger = new Logger(BlogNewsletterMailer.name);

  isSmtpConfigured(): boolean {
    return this.isConfigured();
  }

  private isConfigured(): boolean {
    return Boolean(
      process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_PORT?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASSWORD?.trim() &&
      process.env.SMTP_FROM?.trim(),
    );
  }

  private transporter() {
    const port = Number(process.env.SMTP_PORT);
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST!.trim(),
      port,
      secure: process.env.SMTP_SECURE === 'true' || port === 465,
      auth: {
        user: process.env.SMTP_USER!.trim(),
        pass: process.env.SMTP_PASSWORD!.trim(),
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
   * Best-effort confirmation email with a one-click tokenized unsubscribe URL.
   * Never throws into the HTTP handler so SMTP hiccups never break subscribing
   * or leak mail-server details to callers.
   */
  async sendWelcomeEmail(
    recipient: string,
    rawUnsubscribeToken: string,
  ): Promise<void> {
    if (!this.isConfigured()) return;

    const baseUrl = (
      process.env.FRONTEND_URL?.trim() || 'https://ilhamfirmanashari.my.id'
    ).replace(/\/+$/, '');
    const unsubscribeUrl = `${baseUrl}/blogs/unsubscribe?token=${encodeURIComponent(rawUnsubscribeToken)}`;
    const blogUrl = `${baseUrl}/blogs`;

    try {
      const { subject, text, html } = renderBilingualEmail({
        category: 'announcement',
        id: {
          subject: 'Langganan Artikel Blog — Ilham Firman Ashari',
          heading: 'Terima kasih telah berlangganan',
          greeting: 'Halo,',
          paragraphs: [
            'Email Anda sudah terdaftar untuk menerima notifikasi artikel terbaru dan lab interaktif dari blog Ilham Firman Ashari.',
            'Anda juga dapat masuk menggunakan akun Google di halaman blog untuk menyimpan (bookmark) dan menyukai artikel favorit Anda.',
          ],
          cta: { label: 'Buka Daftar Artikel', url: blogUrl },
          closing: [
            `Jika sewaktu-waktu ingin berhenti berlangganan, buka tautan ini: [Berhenti berlangganan](${unsubscribeUrl})`,
          ],
        },
        en: {
          subject: 'Blog Subscription — Ilham Firman Ashari',
          heading: 'Thanks for subscribing',
          greeting: 'Hello,',
          paragraphs: [
            'Your email is now subscribed to new articles and interactive labs from Ilham Firman Ashari.',
            'You can also sign in with Google on the blog to bookmark and like articles for quick filtering later.',
          ],
          cta: { label: 'Browse Articles', url: blogUrl },
          closing: [
            `You can unsubscribe at any time using this link: [Unsubscribe](${unsubscribeUrl})`,
          ],
        },
        footerReason: {
          id: 'Anda menerima email ini karena mendaftar notifikasi artikel blog.',
          en: 'You received this email because you subscribed to blog updates.',
        },
      });

      await this.transporter().sendMail({
        from: process.env.SMTP_FROM!.trim(),
        to: recipient,
        subject,
        text,
        html,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send blog newsletter confirmation: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Sends a blog update / new-article broadcast to one subscriber with a fresh
   * one-click tokenized unsubscribe URL. Returns true when handed off to SMTP.
   */
  async sendBroadcastEmail(params: {
    recipient: string;
    rawUnsubscribeToken: string;
    subject: string;
    heading: string;
    paragraphs: string[];
    cta?: { labelId: string; labelEn: string; url: string };
  }): Promise<boolean> {
    if (!this.isConfigured()) return false;

    const baseUrl = (
      process.env.FRONTEND_URL?.trim() || 'https://ilhamfirmanashari.my.id'
    ).replace(/\/+$/, '');
    const unsubscribeUrl = `${baseUrl}/blogs/unsubscribe?token=${encodeURIComponent(params.rawUnsubscribeToken)}`;
    const blogUrl = `${baseUrl}/blogs`;
    const ctaUrl = params.cta?.url || blogUrl;

    try {
      const { subject, text, html } = renderBilingualEmail({
        category: 'announcement',
        id: {
          subject: params.subject,
          heading: params.heading,
          greeting: 'Halo,',
          paragraphs: params.paragraphs,
          cta: {
            label: params.cta?.labelId || 'Baca Artikel di Blog',
            url: ctaUrl,
          },
          closing: [
            `Jika sewaktu-waktu ingin berhenti berlangganan, buka tautan ini: [Berhenti berlangganan](${unsubscribeUrl})`,
          ],
        },
        en: {
          subject: params.subject,
          heading: params.heading,
          greeting: 'Hello,',
          paragraphs: params.paragraphs,
          cta: {
            label: params.cta?.labelEn || 'Read on the Blog',
            url: ctaUrl,
          },
          closing: [
            `You can unsubscribe at any time using this link: [Unsubscribe](${unsubscribeUrl})`,
          ],
        },
        footerReason: {
          id: 'Anda menerima email ini karena berlangganan notifikasi artikel blog.',
          en: 'You received this email because you subscribed to blog article updates.',
        },
      });

      await this.transporter().sendMail({
        from: process.env.SMTP_FROM!.trim(),
        to: params.recipient,
        subject,
        text,
        html,
      });
      return true;
    } catch (error) {
      this.logger.warn(
        `Failed to send blog broadcast to ${params.recipient}: ${(error as Error).message}`,
      );
      return false;
    }
  }
}
