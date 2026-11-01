import { EMAIL_LOGO_URL } from '../auth/email-branding';

/** The look every email from this site shares: a light page, one white card, the logo, a title, the content, a quiet footer. */
const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/**
 * Wraps the content of an email in the shared card. Tables and inline styles only, so it looks the same in Gmail, Outlook and
 * Apple Mail. `heading` and `body` are HTML: the caller escapes any value that is data (see `escapeHtml`).
 */
export function emailHtml(parts: {
  title?: string;
  heading: string;
  body: string;
}): string {
  const title = (parts.title ?? parts.heading).replace(/<[^>]*>/g, '');
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:${FONT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden">
<tr><td style="height:5px;line-height:5px;font-size:0;background:#7c3aed;background-image:linear-gradient(90deg,#22d3ee,#7c3aed)">&nbsp;</td></tr>
<tr><td style="padding:26px 32px 0"><img src="${EMAIL_LOGO_URL}" alt="IFA" height="34" style="display:block;height:34px;width:auto;border:0"></td></tr>
<tr><td style="padding:18px 32px 0"><h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:700;color:#111827">${parts.heading}</h1></td></tr>
<tr><td style="padding:14px 32px 30px;font-size:15px;line-height:1.65;color:#374151">${parts.body}</td></tr>
<tr><td style="padding:18px 32px;background:#f9fafb;border-top:1px solid #eef0f3;font-size:12px;line-height:1.6;color:#9ca3af">Ilham Firman Ashari &middot; ilhamfirmanashari.my.id<br>Email otomatis, mohon tidak dibalas. &middot; Automated e-mail, please do not reply.</td></tr>
</table></td></tr></table></body></html>`;
}

/** A one-time code in its own framed box. */
export function emailCodeBox(codeHtml: string): string {
  return `<div style="margin:22px 0;padding:18px 12px;border-radius:12px;background:#f1f5f9;border:1px solid #e2e8f0;text-align:center"><span style="font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:32px;letter-spacing:8px;font-weight:700;color:#0f172a">${codeHtml}</span></div>`;
}

/** The main button of an email. */
export function emailButton(labelHtml: string, urlHtml: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td style="border-radius:10px;background:#101828"><a href="${urlHtml}" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px">${labelHtml}</a></td></tr></table>`;
}

/** Label and value pairs in a soft panel. */
export function emailDetails(rowsHtml: [string, string][]): string {
  if (rowsHtml.length === 0) return '';
  const rows = rowsHtml
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 0;width:38%;vertical-align:top;font-size:13px;color:#6b7280">${label}</td><td style="padding:6px 0;vertical-align:top;font-size:14px;font-weight:600;color:#111827">${value}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;padding:8px 16px;background:#f9fafb;border:1px solid #eef0f3;border-radius:12px"><tbody>${rows}</tbody></table>`;
}
