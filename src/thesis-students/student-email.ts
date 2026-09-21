import { EMAIL_LOGO_HTML } from '../auth/email-branding';

export type EmailSpec = {
  subject: string;
  heading: string;
  greeting: string;
  /** `**bold**` marks emphasis; everything is HTML-escaped before it is applied. */
  paragraphs: string[];
  details?: [label: string, value: string][];
  /** Rendered after the details. */
  closing?: string[];
  cta?: { label: string; url: string | null };
  /** Plain-text-only link line, e.g. "Open the dashboard: <url>". */
  textLink?: string;
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function emphasise(value: string): string {
  return escapeHtml(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function stripEmphasis(value: string): string {
  return value.replace(/\*\*(.+?)\*\*/g, '$1');
}

/**
 * One renderer for every student-facing email, so the two languages can never
 * drift in layout — only the copy differs. Values inserted into the copy are
 * escaped for HTML here, not at each call site.
 */
export function renderEmail(spec: EmailSpec): {
  subject: string;
  text: string;
  html: string;
} {
  const text = [
    spec.greeting,
    '',
    ...spec.paragraphs.map(stripEmphasis),
    ...(spec.details ?? []).map(([label, value]) => `${label}: ${value}`),
    ...(spec.closing ?? []).map(stripEmphasis),
    ...(spec.textLink ? ['', spec.textLink] : []),
  ].join('\n');

  const button =
    spec.cta?.url && spec.cta.label
      ? `<p style="margin:24px 0">
          <a href="${escapeHtml(spec.cta.url)}" style="background:#101828;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">
            ${escapeHtml(spec.cta.label)}
          </a>
        </p>`
      : '';

  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
      ${EMAIL_LOGO_HTML}
      <h2 style="margin-bottom:8px">${escapeHtml(spec.heading)}</h2>
      <p>${escapeHtml(spec.greeting)}</p>
      ${spec.paragraphs.map((paragraph) => `<p>${emphasise(paragraph)}</p>`).join('\n')}
      ${(spec.details ?? [])
        .map(
          ([label, value]) =>
            `<p style="margin:4px 0"><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`,
        )
        .join('\n')}
      ${(spec.closing ?? []).map((paragraph) => `<p>${emphasise(paragraph)}</p>`).join('\n')}
      ${button}
    </div>
  `;
  return { subject: spec.subject, text, html };
}
