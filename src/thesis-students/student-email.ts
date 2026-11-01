import {
  emailButton,
  emailCodeBox,
  emailDetails,
  emailHtml,
} from '../common/email-layout';

export type EmailSpec = {
  subject: string;
  heading: string;
  greeting: string;
  /** `**bold**` marks emphasis; everything is HTML-escaped before it is applied. */
  paragraphs: string[];
  /** A one-time code, shown large on its own line after the paragraphs (verification codes). */
  code?: string;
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

/**
 * A tiny, safe subset of Markdown: **bold**, *italic* and [label](https://url).
 * The text is HTML-escaped first, so nothing the author types can become
 * markup other than these three constructs; links must be http(s).
 */
function emphasise(value: string): string {
  return escapeHtml(value)
    .replace(
      /\[([^\]]+?)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" style="color:#2563eb">$1</a>',
    )
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(?!\s)(.+?)(?<!\s)\*/g, '<em>$1</em>');
}

/** The plain-text twin: the markers go, links keep their address. */
export function stripEmphasis(value: string): string {
  return value
    .replace(/\[([^\]]+?)\]\((https?:\/\/[^\s)]+)\)/g, '$1 ($2)')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(?!\s)(.+?)(?<!\s)\*/g, '$1');
}

const BULLET = /^-\s+/;
const NUMBERED = /^\d+[.)]\s+/;

/**
 * Consecutive "- item" (or "1. item") paragraphs become one list; the rest
 * stay paragraphs.
 */
function renderParagraphs(paragraphs: string[]): string {
  const html: string[] = [];
  let items: string[] = [];
  let tag: 'ul' | 'ol' = 'ul';
  const flush = () => {
    if (items.length === 0) return;
    html.push(
      `<${tag} style="margin:8px 0 8px 20px;padding:0">${items.map((item) => `<li>${emphasise(item)}</li>`).join('')}</${tag}>`,
    );
    items = [];
  };
  for (const paragraph of paragraphs) {
    const kind = BULLET.test(paragraph)
      ? 'ul'
      : NUMBERED.test(paragraph)
        ? 'ol'
        : null;
    if (kind) {
      if (kind !== tag) flush();
      tag = kind;
      items.push(paragraph.replace(kind === 'ul' ? BULLET : NUMBERED, ''));
    } else {
      flush();
      html.push(`<p style="margin:0 0 12px">${emphasise(paragraph)}</p>`);
    }
  }
  flush();
  return html.join('\n');
}

export function renderEmail(spec: EmailSpec): {
  subject: string;
  text: string;
  html: string;
} {
  const text = [
    spec.greeting,
    '',
    ...spec.paragraphs.map(stripEmphasis),
    ...(spec.code ? ['', spec.code, ''] : []),
    ...(spec.details ?? []).map(([label, value]) => `${label}: ${value}`),
    ...(spec.closing ?? []).map(stripEmphasis),
    ...(spec.textLink ? ['', spec.textLink] : []),
  ].join('\n');

  const button =
    spec.cta?.url && spec.cta.label
      ? emailButton(escapeHtml(spec.cta.label), escapeHtml(spec.cta.url))
      : '';

  const html = emailHtml({
    title: spec.subject,
    heading: escapeHtml(spec.heading),
    body: `
      <p style="margin:0 0 12px">${escapeHtml(spec.greeting)}</p>
      ${renderParagraphs(spec.paragraphs)}
      ${spec.code ? emailCodeBox(escapeHtml(spec.code)) : ''}
      ${emailDetails((spec.details ?? []).map(([label, value]) => [escapeHtml(label), escapeHtml(value)]))}
      ${(spec.closing ?? []).map((paragraph) => `<p style="margin:0 0 12px;font-size:14px;color:#6b7280">${emphasise(paragraph)}</p>`).join('\n')}
      ${button}
    `,
  });
  return { subject: spec.subject, text, html };
}
