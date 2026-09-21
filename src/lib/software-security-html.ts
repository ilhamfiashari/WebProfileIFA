import type { Locale } from "@/i18n/config";
import { type TFunction, createT } from "@/i18n/translate";
import {
  type SoftwareSecurityMeeting,
  softwareSecurityMeetings,
  softwareSecurityReferences,
  softwareSecurityTextbook,
} from "@/data/software-security-course";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function list(items: string[]) {
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

function references(meeting: SoftwareSecurityMeeting, t: TFunction) {
  if (meeting.readingScope) {
    return `<p>${escapeHtml(softwareSecurityTextbook.citation)}</p><p>${escapeHtml(t("Bagian yang dibahas: {scope}.", { scope: meeting.readingScope }))}</p>`;
  }
  return `<ol>${(meeting.references ?? [])
    .map((key) => {
      const reference = softwareSecurityReferences[key];
      return `<li><a href="${escapeHtml(reference.url)}" target="_blank" rel="noreferrer">${escapeHtml(reference.title)}</a></li>`;
    })
    .join("")}${(meeting.customReferences ?? [])
    .map(
      (reference) =>
        `<li><a href="${escapeHtml(reference.url)}" target="_blank" rel="noreferrer">${escapeHtml(reference.title)}</a></li>`,
    )
    .join("")}</ol>`;
}

function meetingArticle(meeting: SoftwareSecurityMeeting, t: TFunction, includeHeading = true) {
  return `<article class="meeting">
    ${
      includeHeading
        ? `<header class="meeting-header">
      <span class="eyebrow">${escapeHtml(t("Pertemuan {n}", { n: meeting.number }))} · ${escapeHtml(t(meeting.phase))}</span>
      <h2>${escapeHtml(meeting.title)}</h2>
      <p class="lead">${escapeHtml(meeting.overview)}</p>
    </header>`
        : ""
    }
    <section>
      <h3>${t("Capaian Pembelajaran")}</h3>
      ${list(meeting.objectives)}
    </section>
    <section>
      <h3>${t("Materi Inti")}</h3>
      ${list(meeting.topics)}
    </section>
    <div class="practice-grid">
      <section class="panel">
        <h3>${t("Aktivitas Pembelajaran")}</h3>
        <p>${escapeHtml(meeting.activity)}</p>
      </section>
      <section class="panel">
        <h3>${t("Luaran")}</h3>
        <p>${escapeHtml(meeting.deliverable)}</p>
      </section>
    </div>
    <section class="assessment">
      <h3>${t("Asesmen")}</h3>
      <p>${escapeHtml(meeting.assessment)}</p>
    </section>
    <section>
      <h3>${t("Referensi Utama")}</h3>
      ${references(meeting, t)}
    </section>
  </article>`;
}

function documentShell(
  title: string,
  description: string,
  body: string,
  t: TFunction,
  locale: Locale,
) {
  return `<!doctype html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: light; --ink:#172033; --muted:#5e687a; --line:#dfe4ee; --soft:#f5f3ff; --primary:#6d4aff; --navy:#10142d; }
    * { box-sizing:border-box; }
    body { margin:0; background:#f5f7fb; color:var(--ink); font:16px/1.7 Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
    .document { width:min(940px,calc(100% - 32px)); margin:40px auto; background:#fff; border:1px solid var(--line); border-radius:20px; box-shadow:0 20px 60px rgba(16,20,45,.08); overflow:hidden; }
    .cover { padding:56px; color:#fff; background:linear-gradient(135deg,var(--navy),#27206b 60%,#4d38bd); }
    .cover .label,.eyebrow { display:inline-block; margin-bottom:12px; color:#c8bdff; font-size:12px; font-weight:800; letter-spacing:.09em; text-transform:uppercase; }
    .cover h1 { max-width:760px; margin:0 0 14px; font-size:clamp(32px,6vw,56px); line-height:1.08; }
    .cover p { max-width:700px; margin:0; color:#e2ddff; font-size:18px; }
    .content { padding:48px 56px; }
    .meeting { padding:0 0 44px; }
    .meeting + .meeting { padding-top:44px; border-top:2px solid var(--line); }
    .meeting-header { margin-bottom:30px; }
    .meeting-header .eyebrow { color:var(--primary); }
    h2 { margin:0 0 12px; font-size:32px; line-height:1.2; }
    h3 { margin:0 0 10px; font-size:17px; }
    section { margin:26px 0; }
    p { margin:0; }
    .lead { color:var(--muted); font-size:18px; }
    ul,ol { margin:10px 0 0; padding-left:22px; }
    li + li { margin-top:7px; }
    a { color:#5133d6; text-decoration-thickness:1px; text-underline-offset:3px; }
    .practice-grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin:26px 0; }
    .panel,.assessment { padding:20px; border:1px solid var(--line); border-radius:14px; background:#fafbfe; }
    .assessment { border-color:#d9d0ff; background:var(--soft); }
    .footer { padding:24px 56px; color:var(--muted); font-size:13px; border-top:1px solid var(--line); background:#fafbfe; }
    @media (max-width:680px) { .cover,.content,.footer { padding:30px 24px; } .practice-grid { grid-template-columns:1fr; } }
    @media print { body { background:#fff; } .document { width:100%; margin:0; border:0; border-radius:0; box-shadow:none; } .meeting { break-inside:avoid; } a { color:inherit; } }
  </style>
</head>
<body>
  <main class="document">
    ${body}
    <footer class="footer">${t("Materi contoh")} · ${t("Keamanan dalam Perangkat Lunak")} · Ilham Firman Ashari</footer>
  </main>
</body>
</html>`;
}

export function buildSoftwareSecurityMeetingHtml(
  meeting: SoftwareSecurityMeeting,
  locale: Locale = "id",
) {
  const t = createT(locale);
  const title = `${t("Pertemuan {n}", { n: meeting.number })} — ${meeting.title}`;
  return documentShell(
    `${title} | ${t("Keamanan dalam Perangkat Lunak")}`,
    meeting.overview,
    `<header class="cover">
      <span class="label">${t("Keamanan dalam Perangkat Lunak")} · ${t("Pertemuan {n}", { n: meeting.number })}</span>
      <h1>${escapeHtml(meeting.title)}</h1>
      <p>${escapeHtml(meeting.overview)}</p>
    </header>
    <div class="content">${meetingArticle(meeting, t, false)}</div>`,
    t,
    locale,
  );
}

export function buildSoftwareSecurityCourseHtml(
  meetings: SoftwareSecurityMeeting[] = softwareSecurityMeetings,
  locale: Locale = "id",
) {
  const t = createT(locale);
  return documentShell(
    `${t("Materi 16 Pertemuan")} | ${t("Keamanan dalam Perangkat Lunak")}`,
    t("Rencana materi profesional Keamanan dalam Perangkat Lunak untuk 16 pertemuan."),
    `<header class="cover">
      <span class="label">Teaching Material · ${t("16 Pertemuan")}</span>
      <h1>${t("Keamanan dalam Perangkat Lunak")}</h1>
      <p>${escapeHtml(t("Pertemuan 1–13 mengikuti buku Khan, Kumar, & Khan (2023), Software Security: Concepts & Practices; Pertemuan 14–16 memperdalam praktik dengan OWASP Top 10:2025, OWASP ASVS 5.0.0, dan NIST SSDF 1.1."))}</p>
    </header>
    <div class="content">${meetings.map((meeting) => meetingArticle(meeting, t)).join("")}</div>`,
    t,
    locale,
  );
}
