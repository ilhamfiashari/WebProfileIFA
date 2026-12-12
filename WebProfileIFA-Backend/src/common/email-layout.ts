/**
 * The look every email from this site shares: a centred branded header, an eyebrow naming the kind of email, the content in
 * Indonesian with its English twin in italic beneath, and a quiet footer. Tables and inline styles only, so it looks the same
 * in Gmail, Outlook and Apple Mail. Visual reference: the approved preview in `.superpowers/sdd`.
 */
const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/** The header tile needs the square logo (the wide one does not fit in it). */
export const EMAIL_LOGO_SQUARE_URL =
  'https://ilhamfirmanashari.my.id/images/logo-square.png';

export type EmailCategory =
  'security' | 'code' | 'bimbingan' | 'perwalian' | 'announcement' | 'admin';

/** The small uppercase line above the heading: what kind of email this is, in both languages, in the category's colour. */
export const EMAIL_CATEGORIES: Record<
  EmailCategory,
  { id: string; en: string; color: string }
> = {
  security: {
    id: 'Peringatan keamanan',
    en: 'Security alert',
    color: '#e11d48',
  },
  code: { id: 'Kode verifikasi', en: 'Verification code', color: '#4f46e5' },
  bimbingan: { id: 'Bimbingan', en: 'Supervision', color: '#0d9488' },
  perwalian: { id: 'Perwalian', en: 'Academic advising', color: '#0284c7' },
  announcement: { id: 'Pengumuman', en: 'Announcement', color: '#d97706' },
  admin: { id: 'Admin', en: 'Admin', color: '#475569' },
};

/** Escapes a data value for HTML text and attribute positions. */
function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** One footer line: the Indonesian text with its English twin in italic after it. Both are HTML (the caller escapes data). */
export function emailFooterLine(idHtml: string, enHtml: string): string {
  return `${idHtml} <span style="font-style:italic">· ${enHtml}</span>`;
}

/** The line every email's footer ends with unless its sender says why the email was sent. */
export const EMAIL_DEFAULT_FOOTER = emailFooterLine(
  'Email ini dikirim otomatis. Mohon tidak membalas.',
  'This e-mail was sent automatically. Please do not reply.',
);

/**
 * Wraps the content of an email in the shared card. `heading`, `subheading`, `body` and `footer` are HTML: the caller escapes
 * any value that is data. `heading` is the Indonesian title and `subheading` its English twin.
 */
/** Strips HTML tags and residual angle brackets in bounded linear O(n) time (no regex backtracking). */
function stripHtmlTags(raw: string): string {
  const text = typeof raw === 'string' ? raw.slice(0, 10_000) : '';
  const out: string[] = [];
  const openStarts: number[] = [];
  for (const ch of text) {
    if (ch === '<') {
      openStarts.push(out.length);
    } else if (ch === '>') {
      if (openStarts.length > 0) {
        out.length = openStarts.pop()!;
      }
    } else {
      out.push(ch);
    }
  }
  return out.join('').trim();
}

export function emailHtml(parts: {
  title?: string;
  category: EmailCategory;
  heading: string;
  /** The English twin of the heading; empty when it would be the same. */
  subheading: string;
  body: string;
  footer: string;
}): string {
  const title = esc(stripHtmlTags(parts.title ?? parts.heading));
  const eyebrow = EMAIL_CATEGORIES[parts.category];
  const subheading = parts.subheading
    ? `<div style="margin-top:4px;font-size:15px;color:#64748b;font-style:italic">${parts.subheading}</div>`
    : '';
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:${FONT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 1px 3px rgba(15,23,42,.08)">
<tr><td align="center" style="background:#1e1b4b;background-image:linear-gradient(120deg,#0b1f4d 0%,#1e1b4b 55%,#3b1d75 100%);padding:28px 28px 24px;text-align:center">
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto"><tr><td style="width:64px;height:64px;border-radius:18px;background:#ffffff;text-align:center;vertical-align:middle"><img src="${EMAIL_LOGO_SQUARE_URL}" width="52" height="52" alt="IFA" style="display:inline-block;vertical-align:middle;border:0"></td></tr></table>
<div style="margin-top:14px;font-size:19px;font-weight:800;letter-spacing:-.01em;color:#ffffff">Ilham Firman Ashari</div>
<div style="margin-top:3px;font-size:13px;color:#a5f3fc">Teknik Informatika</div>
<div style="font-size:12px;color:#c4b5fd;font-style:italic">Institut Teknologi Sumatera</div></td></tr>
<tr><td style="height:4px;line-height:4px;font-size:0;background:#22d3ee;background-image:linear-gradient(90deg,#06b6d4,#14b8a6,#7c3aed)">&nbsp;</td></tr>
<tr><td style="padding:28px 28px 6px">
<div style="font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${eyebrow.color}">${eyebrow.id === eyebrow.en ? eyebrow.id : `${eyebrow.id} · ${eyebrow.en}`}</div>
<h1 style="margin:8px 0 0;font-size:26px;line-height:1.25;font-weight:800;color:#0f172a">${parts.heading}</h1>
${subheading}</td></tr>
<tr><td style="padding:14px 28px 26px;font-size:15px;line-height:1.65;color:#334155">${parts.body}</td></tr>
<tr><td style="background:#f8fafc;border-top:1px solid #eef2f7;padding:18px 28px;font-size:12px;line-height:1.6;color:#94a3b8">${parts.footer}<br>&copy; Ilham Firman Ashari · ilhamfirmanashari.my.id</td></tr>
</table></td></tr></table></body></html>`;
}

/** A warning or tip in a tinted box: the Indonesian text (HTML) with its English twin (HTML) in italic beneath. */
export function emailCallout(idHtml: string, enHtml: string): string {
  return `<div style="margin:18px 0 4px;padding:14px 16px;border-radius:12px;background:#fff7ed;border:1px solid #fed7aa;font-size:14px;line-height:1.6;color:#9a3412">${idHtml}<div style="margin-top:4px;font-style:italic;color:#c2410c;font-size:13px">${enHtml}</div></div>`;
}

/** A one-time code in its own framed box, shown once; the letter-spacing does the visual spacing. */
export function emailCodeBox(code: string): string {
  return `<div style="margin:18px 0;padding:22px 12px;border-radius:14px;background:#eef2ff;border:1px solid #c7d2fe;text-align:center"><span style="font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:36px;letter-spacing:10px;font-weight:800;color:#1e1b4b">${esc(code)}</span></div>`;
}

/** The main button of an email: the Indonesian label, then the English one muted after it. */
export function emailButton(
  label: string,
  url: string,
  enLabel?: string,
): string {
  const twin = enLabel
    ? ` <span style="font-weight:400;opacity:.85">· ${esc(enLabel)}</span>`
    : '';
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 4px"><tr><td style="border-radius:10px;background:#4f46e5"><a href="${esc(url)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:10px">${esc(label)}${twin}</a></td></tr></table>`;
}

/**
 * Label and value pairs in a soft panel. Each row is `[idLabel, enLabel, value, enValue?]`: the English label sits small and
 * italic under the Indonesian one, and the English value follows the value muted and italic when it differs. Plain text in;
 * everything is escaped here.
 */
export function emailDetails(
  rows: [idLabel: string, enLabel: string, value: string, enValue?: string][],
): string {
  if (rows.length === 0) return '';
  const cells = rows
    .map(([idLabel, enLabel, value, enValue], index) => {
      const border = index === 0 ? '' : 'border-top:1px solid #eef2f7;';
      const twin =
        enValue && enValue !== value
          ? ` <span style="font-weight:400;color:#94a3b8;font-style:italic">· ${esc(enValue)}</span>`
          : '';
      const enLabelHtml =
        enLabel && enLabel !== idLabel
          ? `<br><span style="font-size:11px;color:#94a3b8;font-style:italic">${esc(enLabel)}</span>`
          : '';
      return `<tr><td style="padding:7px 0;${border}width:40%;vertical-align:top;font-size:13px;color:#475569">${esc(idLabel)}${enLabelHtml}</td><td style="padding:7px 0;${border}vertical-align:top;font-size:14px;font-weight:600;color:#0f172a;overflow-wrap:anywhere;word-break:break-word">${esc(value).replace(/\n/g, '<br>')}${twin}</td></tr>`;
    })
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0 4px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px"><tr><td style="padding:10px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${cells}</table></td></tr></table>`;
}
