import {
  type EmailCategory,
  EMAIL_DEFAULT_FOOTER,
  emailButton,
  emailCallout,
  emailCodeBox,
  emailDetails,
  emailFooterLine,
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

// The characters the mini-markdown reads; `escapeMarkdown` puts a backslash in front of each so data stays literal text.
const MARKDOWN_CHARS = '\\*[]()';
const ESCAPED = /\\([\\*[\]()])/g;
// Private-use stand-ins, so an escaped character survives the markdown passes untouched and is put back at the end.
const hideEscapes = (value: string) =>
  value.replace(ESCAPED, (_, char: string) =>
    String.fromCharCode(0xe000 + MARKDOWN_CHARS.indexOf(char)),
  );
const restoreEscapes = (value: string) =>
  value.replace(
    /[\ue000-\ue005]/g,
    (char) => MARKDOWN_CHARS[char.charCodeAt(0) - 0xe000],
  );

/**
 * Makes text typed by someone else (a name, a place) literal inside a paragraph, greeting, closing or callout: a name like
 * `[x](https://evil)` or `**x**` would otherwise become a link or bold in the recipient's inbox. `emphasise` and
 * `stripEmphasis` honour the backslashes and drop them again.
 */
export function escapeMarkdown(text: string): string {
  return text.replace(/[\\*[\]()]/g, (char) => `\\${char}`);
}

/**
 * A tiny, safe subset of Markdown: **bold**, *italic* and [label](https://url).
 * The text is HTML-escaped first, so nothing the author types can become
 * markup other than these three constructs; links must be http(s). Characters
 * escaped with `escapeMarkdown` stay literal.
 */
function emphasise(value: string): string {
  return restoreEscapes(
    escapeHtml(hideEscapes(value))
      .replace(
        /\[([^\]]+?)\]\((https?:\/\/[^\s)]+)\)/g,
        '<a href="$2" style="color:#2563eb">$1</a>',
      )
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(?!\s)(.+?)(?<!\s)\*/g, '<em>$1</em>'),
  );
}

/** The plain-text twin: the markers go, links keep their address. */
export function stripEmphasis(value: string): string {
  return restoreEscapes(
    hideEscapes(value)
      .replace(/\[([^\]]+?)\]\((https?:\/\/[^\s)]+)\)/g, '$1 ($2)')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/\*(?!\s)(.+?)(?<!\s)\*/g, '$1'),
  );
}

/**
 * A supervisor's note (written with the admin note editor's Markdown: **bold**, *italic*, ~~strike~~, "- " / "1. " lists)
 * as plain text for an email details row, which escapes everything it is given: the markers go, line breaks and list
 * numbers stay.
 */
export function plainNote(value: string): string {
  return stripEmphasis(value).replace(/~~(.+?)~~/g, '$1');
}

const BULLET = /^-\s+/;
const NUMBERED = /^\d+[.)]\s+/;

/**
 * Paragraph pairs: each Indonesian paragraph, then its English twin in italic slate. A twin identical to the original (a
 * supervisor's own words, a name) is not repeated, and the original then takes the gap the pair would have had (`style.solo`).
 * "- item" / "1. item" pairs become one list whose items carry their twin. English items beyond the Indonesian ones are
 * appended in the English style rather than dropped.
 */
function renderPairedParagraphs(
  ids: string[],
  ens: string[],
  style: { id: string; en: string; solo: string },
): string {
  const html: string[] = [];
  let items: string[] = [];
  let tag: 'ul' | 'ol' = 'ul';
  const flush = () => {
    if (items.length === 0) return;
    html.push(
      `<${tag} style="margin:8px 0 14px 20px;padding:0">${items.join('')}</${tag}>`,
    );
    items = [];
  };
  const twinDiv = (h: string) =>
    `<div style="color:#64748b;font-style:italic;font-size:14px">${h}</div>`;
  for (let index = 0; index < Math.max(ids.length, ens.length); index++) {
    const id: string | undefined = ids[index];
    const en: string = ens[index] ?? id;
    const lead = id ?? en;
    const kind = BULLET.test(lead) ? 'ul' : NUMBERED.test(lead) ? 'ol' : null;
    if (kind) {
      if (kind !== tag) flush();
      tag = kind;
      const strip = kind === 'ul' ? BULLET : NUMBERED;
      const enText = emphasise(en.replace(strip, ''));
      items.push(
        id === undefined
          ? `<li>${twinDiv(enText)}</li>`
          : `<li>${emphasise(id.replace(strip, ''))}${en === id ? '' : twinDiv(enText)}</li>`,
      );
    } else {
      flush();
      if (id === undefined) {
        html.push(`<p style="${style.en}">${emphasise(en)}</p>`);
      } else if (en === id) {
        html.push(`<p style="${style.solo}">${emphasise(id)}</p>`);
      } else {
        html.push(
          `<p style="${style.id}">${emphasise(id)}</p>`,
          `<p style="${style.en}">${emphasise(en)}</p>`,
        );
      }
    }
  }
  flush();
  return html.join('\n');
}

const BODY_STYLE = {
  id: 'margin:0',
  en: 'margin:2px 0 14px;color:#64748b;font-style:italic;font-size:14px',
  solo: 'margin:0 0 14px',
};
const CLOSING_STYLE = {
  id: 'margin:12px 0 0;font-size:14px;color:#475569',
  en: 'margin:2px 0 0;font-size:13px;color:#64748b;font-style:italic',
  solo: 'margin:12px 0 0;font-size:14px;color:#475569',
};

/**
 * The one email layout: Indonesian first, the English twin in italic directly beneath each piece. The subject is Indonesian
 * only. `callout` is a tinted warning/tip box (same mini-markdown as the paragraphs); `footerReason` says why this email was
 * sent and replaces nothing: it goes above the default "sent automatically" line.
 */
export function renderBilingualEmail(input: {
  category: EmailCategory;
  id: EmailSpec;
  en: EmailSpec;
  callout?: { id: string; en: string };
  footerReason?: { id: string; en: string };
}): { subject: string; text: string; html: string } {
  const { id, en, callout, footerReason } = input;

  const twinLines = (a: string, b: string | undefined): string[] =>
    b === undefined || b === a ? [a] : [a, b];
  // Pairs line by line; English lines beyond the Indonesian ones follow on their own instead of being dropped.
  const pairs = (a: string[], b: string[] = []) =>
    Array.from({ length: Math.max(a.length, b.length) }).flatMap((_, index) =>
      a[index] === undefined
        ? [stripEmphasis(b[index])]
        : twinLines(
            stripEmphasis(a[index]),
            b[index] === undefined ? undefined : stripEmphasis(b[index]),
          ),
    );
  const detailRows = (): [string, string, string, string?][] => {
    const idRows = id.details ?? [];
    const enRows = en.details ?? [];
    return Array.from({
      length: Math.max(idRows.length, enRows.length),
    }).map((_, index) => {
      const [label, value] = idRows[index] ?? enRows[index];
      const [enLabel, enValue] = enRows[index] ?? [label, value];
      return idRows[index]
        ? [label, enLabel, value, enValue]
        : [enLabel, '', enValue];
    });
  };

  const text = [
    ...twinLines(stripEmphasis(id.greeting), stripEmphasis(en.greeting)),
    '',
    ...pairs(id.paragraphs, en.paragraphs),
    ...(id.code ? ['', id.code, ''] : []),
    ...detailRows().map(([label, enLabel, value, enValue = value]) => {
      const valueText = enValue === value ? value : `${value} (${enValue})`;
      return `${label}${enLabel === label || !enLabel ? '' : ` / ${enLabel}`}: ${valueText}`;
    }),
    ...(callout
      ? ['', ...twinLines(stripEmphasis(callout.id), stripEmphasis(callout.en))]
      : []),
    ...pairs(id.closing ?? [], en.closing),
    ...(id.textLink ? ['', ...twinLines(id.textLink, en.textLink)] : []),
    ...(footerReason
      ? [
          '',
          ...twinLines(
            stripEmphasis(footerReason.id),
            stripEmphasis(footerReason.en),
          ),
        ]
      : []),
  ].join('\n');

  const button =
    id.cta?.url && id.cta.label
      ? emailButton(id.cta.label, id.cta.url, en.cta?.label)
      : '';

  const details = emailDetails(detailRows());

  const footer = [
    ...(footerReason
      ? [
          emailFooterLine(
            emphasise(footerReason.id),
            emphasise(footerReason.en),
          ),
        ]
      : []),
    EMAIL_DEFAULT_FOOTER,
  ].join('<br>');

  const html = emailHtml({
    title: id.subject,
    category: input.category,
    heading: escapeHtml(id.heading),
    subheading: en.heading === id.heading ? '' : escapeHtml(en.heading),
    body: [
      renderPairedParagraphs([id.greeting], [en.greeting], BODY_STYLE),
      renderPairedParagraphs(id.paragraphs, en.paragraphs, BODY_STYLE),
      id.code ? emailCodeBox(id.code) : '',
      details,
      callout ? emailCallout(emphasise(callout.id), emphasise(callout.en)) : '',
      renderPairedParagraphs(id.closing ?? [], en.closing ?? [], CLOSING_STYLE),
      button,
    ].join('\n'),
    footer,
  });
  return { subject: id.subject, text, html };
}
