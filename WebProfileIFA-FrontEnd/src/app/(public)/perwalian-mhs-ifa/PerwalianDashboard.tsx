import type { Locale } from "@/i18n/config";
import { getT } from "@/i18n/server";
import { type TFunction, msg } from "@/i18n/translate";
import { DashboardWelcomeHero } from "@/components/dashboard/DashboardWelcomeHero";
import { callUserAccount } from "@/lib/userAccountApi";
import { type SessionUser, getCurrentSession } from "@/lib/userSession";
import {
  type MyFeedbackReport,
  type MyPerwalianIssue,
  type PerwalianAccess,
  getGeneralSiteSettings,
  getMyFeedbackReports,
  getMyPerwalianIssues,
} from "@/utils/api";
import {
  AlertCircle,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  GraduationCap,
  Headphones,
  Info,
  Lock,
  Mail,
  MessageCircle,
  Paperclip,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { FeedbackHistoryTable } from "../dashboard-mahasiswa/lapor/FeedbackHistoryTable";
import { LaporForm } from "../dashboard-mahasiswa/lapor/LaporForm";
import { LanguagePreference } from "../dashboard-mahasiswa/pengaturan/_components/LanguagePreference";
import { MfaSettings } from "../dashboard-mahasiswa/pengaturan/_components/MfaSettings";
import {
  SettingsBadge,
  SettingsCard,
  SettingsRow,
} from "../dashboard-mahasiswa/pengaturan/_components/SettingsRow";
import { ThemePreference } from "../dashboard-mahasiswa/pengaturan/_components/ThemePreference";
import { SessionsList } from "../dashboard-mahasiswa/pengaturan/sesi/SessionsList";
import {
  type AccountSettings,
  type ActiveSession,
  formatDateTime,
} from "../dashboard-mahasiswa/pengaturan/types";
import { PerwalianChatPanel } from "./PerwalianChatPanel";
import { PerwalianChatTools } from "./PerwalianChatTools";
import styles from "./PerwalianDashboard.module.css";
import { PerwalianHistoryDetails, PerwalianHistoryPanel } from "./PerwalianHistory";
import { PerwalianIssueDialog } from "./PerwalianIssueDialog";
import { PerwalianShell } from "./PerwalianShell";

type Student = NonNullable<PerwalianAccess["student"]>;

type View =
  | "chat"
  | "history"
  | "issues"
  | "guide"
  | "report"
  | "profile"
  | "settings"
  | "sessions";

type Props = {
  user: SessionUser;
  student: Student;
  view: View;
  filter: string;
  guideId: string;
  issueId: string;
};

const TITLES: Partial<Record<View, string>> = {
  chat: msg("Chatbot Perwalian"),
  issues: msg("Kendala Kuliah"),
  guide: msg("Panduan & FAQ"),
  report: msg("Lapor Saran/Bug"),
  profile: msg("Profil"),
  settings: msg("Pengaturan"),
  sessions: msg("Sesi Login Aktif"),
};

const DESCRIPTIONS: Partial<Record<View, string>> = {
  chat: msg("Tanya seputar KRS, jadwal, kurikulum, perwalian, dan informasi akademik lainnya."),
  issues: msg("Laporkan dan pantau permasalahan akademik atau perkuliahan Anda."),
  guide: msg("Panduan layanan perwalian dan jawaban pertanyaan umum."),
  report: msg("Sampaikan saran, masukan, atau laporkan bug/kendala yang kamu temui."),
  profile: msg("Lihat data akun perwalian kamu — email, NIM, angkatan, dan beban SKS."),
  settings: msg("Atur keamanan akun (MFA, sesi login) dan preferensi tampilan."),
  sessions: msg("Lihat dan kelola perangkat yang sedang login ke akun kamu."),
};

/** Rendered only after the server has confirmed an approved allow-list entry. */
export async function PerwalianDashboard({ user, student, view, filter, guideId, issueId }: Props) {
  const { t, locale } = await getT();
  const { logoUrl } = await getGeneralSiteSettings();
  const name = user.name?.trim() || student.email.split("@")[0];
  const chatAccountId = `${student.nim}:${user.email.trim().toLowerCase()}`;
  // Profil/Pengaturan/Lapor/Sesi build their own full-width, Tailwind-styled
  // layout (matching the thesis dashboard's equivalent pages) instead of the
  // narrow main+rightRail split the chat views use.
  const isAccountView =
    view === "profile" || view === "settings" || view === "sessions" || view === "report";

  // Account-level views (settings/sessions) reuse the same generic account
  // service dashboard-mahasiswa's own Pengaturan page calls — it's keyed by
  // email/session, not by bimbingan status, so it works the same here.
  let accountSettings: AccountSettings | null = null;
  let activeSessions: ActiveSession[] | null = null;
  if (view === "settings" || view === "sessions") {
    const session = await getCurrentSession();
    if (session) {
      const identity = { email: session.user.email, sid: session.sid };
      if (view === "settings") {
        const result = await callUserAccount<AccountSettings>("/settings", { identity });
        accountSettings = result.ok ? result.data : null;
      } else {
        const result = await callUserAccount<ActiveSession[]>("/sessions", { identity });
        activeSessions = result.ok && Array.isArray(result.data) ? result.data : null;
      }
    }
  }
  const feedbackHistory = view === "report" ? await getMyFeedbackReports(user.email) : null;
  const issues = view === "issues" ? await getMyPerwalianIssues(user.email) : [];
  const visibleIssues = issues.filter((issue) =>
    filter === "all"
      ? true
      : filter === "resolved"
        ? issue.status === "Selesai"
        : issue.category === filter,
  );
  const selectedIssue = issues.find((issue) => issue.id === issueId) ?? visibleIssues[0] ?? null;

  const title =
    view === "history"
      ? filter === "saved"
        ? t("Chat Tersimpan")
        : t("Histori Chat")
      : t(TITLES[view] ?? "Chatbot Perwalian");
  const description =
    view === "history"
      ? filter === "saved"
        ? t("Kelola percakapan penting yang telah kamu simpan agar mudah dibuka kembali.")
        : t("Lihat percakapan sebelumnya, lanjutkan diskusi, atau simpan percakapan penting.")
      : t(
          DESCRIPTIONS[view] ??
            "Tanya seputar KRS, jadwal, kurikulum, perwalian, dan informasi akademik lainnya.",
        );

  return (
    <PerwalianShell
      user={{ name, email: user.email, picture: user.picture, nim: student.nim }}
      view={view}
      filter={filter}
      logoUrl={logoUrl}
    >
      <div
        className={`${styles.dashboard} ${view === "chat" ? styles.dashboardChat : ""} ${isAccountView ? styles.dashboardFull : ""}`}
      >
        {view === "chat" && (
          <div className={styles.welcomeHero}>
            <DashboardWelcomeHero
              animatedSky
              layout="weather-wide"
              name={name}
              eyebrow={t("Dashboard Perwalian")}
              description={t(
                "Akses informasi akademik, konsultasi perwalian, dan panduan studi dalam satu ruang yang nyaman.",
              )}
              facts={[
                { label: t("Status akses"), value: t("Aktif") },
                { label: t("NIM"), value: student.nim },
                { label: t("Layanan"), value: t("Online") },
              ]}
              locale={locale}
            />
          </div>
        )}
        <main
          id="perwalian-chat"
          className={`${styles.main} ${view === "chat" ? styles.mainChat : ""}`}
        >
          {view !== "chat" && (
            <header className={styles.topBar}>
              <div>
                <div className={styles.headingRow}>
                  <h1>{title}</h1>
                </div>
                <p>{description}</p>
              </div>
              <div className={styles.topActions}>
                {view === "issues" && <PerwalianIssueDialog />}
              </div>
            </header>
          )}

          {view === "history" ? (
            <PerwalianHistoryPanel accountId={chatAccountId} filter={filter} />
          ) : view === "issues" ? (
            <IssuesPanel
              filter={filter}
              issues={visibleIssues}
              selectedId={selectedIssue?.id ?? ""}
              locale={locale}
              t={t}
            />
          ) : view === "guide" ? (
            <GuidePanel filter={filter} guideId={guideId} t={t} />
          ) : view === "report" ? (
            <ReportPanel history={feedbackHistory ?? []} t={t} />
          ) : view === "profile" ? (
            <ProfilePanel student={student} name={name} email={user.email} t={t} />
          ) : view === "settings" ? (
            <SettingsPanel settings={accountSettings} t={t} />
          ) : view === "sessions" ? (
            <SessionsPanel sessions={activeSessions} locale={locale} t={t} />
          ) : (
            <section className={styles.chatPanel} aria-label={t("Area chatbot perwalian")}>
              <PerwalianChatPanel
                accountId={chatAccountId}
                userName={name}
                userPicture={user.picture}
              />
            </section>
          )}
        </main>

        {!isAccountView && (
          <aside className={styles.rightRail} aria-label={t("Ringkasan perwalian")}>
            <div className={styles.semesterCard}>
              <CalendarDays size={20} aria-hidden="true" />
              <span>
                <small>{t("Semester aktif")}</small>
                <strong>{t("Data belum tersedia")}</strong>
              </span>
            </div>

            {view === "history" ? (
              <PerwalianHistoryDetails accountId={chatAccountId} savedOnly={filter === "saved"} />
            ) : view === "issues" ? (
              <IssueDetails issue={selectedIssue} locale={locale} t={t} />
            ) : view === "guide" ? (
              <GuideDetails guideId={guideId} t={t} />
            ) : view === "chat" ? (
              <PerwalianChatTools accountId={chatAccountId} />
            ) : null}
          </aside>
        )}
      </div>
    </PerwalianShell>
  );
}

const ISSUE_CATEGORY_LABELS: Record<string, string> = {
  krs: msg("KRS"),
  schedule: msg("Jadwal"),
  lecturer: msg("Dosen"),
  system: msg("Sistem"),
  administration: msg("Administrasi"),
};

const ISSUE_PRIORITY_LABELS: Record<string, string> = {
  low: msg("Rendah"),
  medium: msg("Sedang"),
  high: msg("Tinggi"),
};

const ISSUE_STATUS_LABELS: Record<string, string> = {
  Baru: msg("Menunggu Dicek"),
  Diproses: msg("Sedang Ditindaklanjuti"),
  Selesai: msg("Selesai"),
};

const ISSUE_STATUS_CLASS: Record<string, string> = {
  Baru: styles.issueStatusBaru,
  Diproses: styles.issueStatusDiproses,
  Selesai: styles.issueStatusSelesai,
};

function IssueStatusBadge({ status, t }: { status: string; t: TFunction }) {
  return (
    <span className={`${styles.issueBadge} ${ISSUE_STATUS_CLASS[status] ?? ""}`}>
      {t(ISSUE_STATUS_LABELS[status] ?? status)}
    </span>
  );
}

function IssuesPanel({
  filter,
  issues,
  selectedId,
  locale,
  t,
}: {
  filter: string;
  issues: MyPerwalianIssue[];
  selectedId: string;
  locale: Locale;
  t: TFunction;
}) {
  const filters = [
    { value: "all", label: t("Semua") },
    { value: "krs", label: "KRS" },
    { value: "schedule", label: t("Jadwal") },
    { value: "lecturer", label: t("Dosen") },
    { value: "system", label: t("Sistem") },
    { value: "administration", label: t("Administrasi") },
    { value: "resolved", label: t("Selesai") },
  ];

  return (
    <section className={styles.issuesPanel} aria-label={t("Daftar kendala kuliah")}>
      <div className={styles.historyToolbar}>
        <div className={styles.historyFilters} aria-label={t("Filter kendala kuliah")}>
          {filters.map(({ value, label }) => (
            <Link
              key={value}
              href={{
                pathname: "/perwalian-mhs-ifa",
                query: { view: "issues", filter: value },
              }}
              className={`${styles.filterPill} ${filter === value ? styles.filterActive : ""}`}
              aria-current={filter === value ? "true" : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      <div className={styles.issuesSectionHeading}>
        <h2>{t("{count} Kendala Kuliah", { count: issues.length })}</h2>
        <div className={styles.issuesSort}>
          <span>{t("Terbaru Dilaporkan")}</span>
        </div>
      </div>

      {issues.length === 0 ? (
        filter === "all" ? (
          <div className={styles.issueEmpty}>
            <span className={styles.issueEmptyIcon} aria-hidden="true">
              <AlertTriangle size={35} />
            </span>
            <h3>{t("Belum ada kendala dilaporkan")}</h3>
            <p>
              {t(
                "Gunakan tombol Laporkan Kendala Baru untuk menyampaikan kendala. Status dan tindak lanjutnya akan muncul di sini.",
              )}
            </p>
          </div>
        ) : (
          <p className={styles.issueFilteredEmpty}>{t("Tidak ada kendala pada filter ini.")}</p>
        )
      ) : (
        <div className={styles.issueList}>
          {issues.map((issue) => (
            <Link
              key={issue.id}
              href={{
                pathname: "/perwalian-mhs-ifa",
                query: { view: "issues", filter, issue: issue.id },
              }}
              scroll={false}
              className={`${styles.issueItem} ${issue.id === selectedId ? styles.issueItemActive : ""}`}
              aria-current={issue.id === selectedId ? "true" : undefined}
            >
              <div className={styles.issueItemTop}>
                <IssueStatusBadge status={issue.status} t={t} />
                <span className={styles.issueBadge}>
                  {t(ISSUE_CATEGORY_LABELS[issue.category] ?? issue.category)}
                </span>
                {issue.priority === "high" && (
                  <span className={`${styles.issueBadge} ${styles.issuePriorityHigh}`}>
                    {t("Prioritas Tinggi")}
                  </span>
                )}
              </div>
              <strong>{issue.title}</strong>
              <p>{issue.description}</p>
              <div className={styles.issueItemMeta}>
                <span>
                  <Clock size={12} aria-hidden="true" />
                  {formatDateTime(locale, issue.createdAt)}
                </span>
                {issue.attachmentName && (
                  <span>
                    <Paperclip size={12} aria-hidden="true" />
                    {t("Ada lampiran")}
                  </span>
                )}
                {issue.adminNote && (
                  <span>
                    <MessageCircle size={12} aria-hidden="true" />
                    {t("Ada tanggapan")}
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

function IssueDetails({
  issue,
  locale,
  t,
}: {
  issue: MyPerwalianIssue | null;
  locale: Locale;
  t: TFunction;
}) {
  if (!issue) {
    return (
      <section className={styles.issueDetailCard} aria-label={t("Detail Kendala")}>
        <h2>{t("Detail Kendala")}</h2>
        <div className={styles.issueDetailEmpty}>
          <span className={styles.issueDetailIcon} aria-hidden="true">
            <AlertTriangle size={24} />
          </span>
          <strong>{t("Belum ada kendala dipilih")}</strong>
          <p>{t("Pilih laporan untuk melihat status, kronologi, dan progres penanganannya.")}</p>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.issueDetailCard} aria-label={t("Detail Kendala")}>
      <h2>{t("Detail Kendala")}</h2>
      <div className={styles.issueDetailHeader}>
        <div className={styles.issueItemTop}>
          <IssueStatusBadge status={issue.status} t={t} />
        </div>
        <strong>{issue.title}</strong>
        <dl className={styles.issueDetailFacts}>
          <dt>{t("Kategori")}</dt>
          <dd>{t(ISSUE_CATEGORY_LABELS[issue.category] ?? issue.category)}</dd>
          <dt>{t("Prioritas")}</dt>
          <dd>{t(ISSUE_PRIORITY_LABELS[issue.priority] ?? issue.priority)}</dd>
          <dt>{t("Dilaporkan")}</dt>
          <dd>{formatDateTime(locale, issue.createdAt)}</dd>
        </dl>
      </div>
      <div className={styles.issueDetailSection}>
        <h3>{t("Kronologi")}</h3>
        <p className={styles.issueDetailText}>{issue.description}</p>
        {issue.attachmentName && (
          <a
            href={`/api/perwalian/issues/${issue.id}/attachment`}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.issueAttachmentLink}
          >
            <Paperclip size={14} aria-hidden="true" />
            <span>{issue.attachmentName}</span>
          </a>
        )}
      </div>
      <div className={styles.issueDetailSection}>
        <h3>{t("Progres Penanganan")}</h3>
        {issue.adminNote ? (
          <>
            <p className={styles.issueAdminNote}>{issue.adminNote}</p>
            {issue.reviewedAt && (
              <p>{t("Diperbarui {date}", { date: formatDateTime(locale, issue.reviewedAt) })}</p>
            )}
          </>
        ) : (
          <p>
            {issue.status === "Baru"
              ? t("Laporan sudah diterima dan menunggu dicek oleh dosen wali.")
              : t("Belum ada catatan tindak lanjut.")}
          </p>
        )}
      </div>
    </section>
  );
}

const REPORT_TIPS = [
  msg("Gunakan deskripsi yang jelas dan lengkap."),
  msg("Sertakan tangkapan layar (screenshot) jika ada."),
  msg("Jangan mencantumkan data sensitif (password, NIM orang lain, dll)."),
  msg("Laporan kamu akan diproses secepatnya."),
];
const REPORT_ADMIN_EMAIL = "firman.ashari@if.itera.ac.id";

function ReportStatCard({
  icon: Icon,
  label,
  value,
  caption,
  accent,
}: {
  icon: IconType;
  label: string;
  value: string;
  caption: string;
  accent: string;
}) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-border bg-background p-5 shadow-sm">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${accent}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-xl font-semibold text-foreground">{value}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{caption}</p>
      </div>
    </div>
  );
}

/** Same shape as dashboard-mahasiswa's own Lapor page (stat cards, form,
 * history, tips sidebar) — reusing its LaporForm/FeedbackHistoryTable
 * directly, since feedback reports were already account-generic, not
 * thesis-specific. */
function ReportPanel({ history, t }: { history: MyFeedbackReport[]; t: TFunction }) {
  const selesaiCount = history.filter((item) => item.status === "Selesai").length;
  const ditinjauCount = history.filter((item) => item.status === "Ditinjau").length;
  const baruCount = history.filter((item) => item.status === "Baru").length;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <ReportStatCard
          icon={MessageCircle}
          label={t("Total Laporan")}
          value={`${history.length}`}
          caption={t("dari awal penggunaan")}
          accent="bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
        />
        <ReportStatCard
          icon={CheckCircle2}
          label={t("Selesai")}
          value={`${selesaiCount}`}
          caption={t("laporan")}
          accent="bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
        />
        <ReportStatCard
          icon={Clock}
          label={t("Ditinjau")}
          value={`${ditinjauCount}`}
          caption={t("laporan")}
          accent="bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400"
        />
        <ReportStatCard
          icon={AlertCircle}
          label={t("Baru")}
          value={`${baruCount}`}
          caption={t("laporan")}
          accent="bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <div>
            <h2 className="mb-1 font-heading text-lg text-foreground">{t("Buat Laporan Baru")}</h2>
            <p className="mb-3 text-sm text-muted-foreground">
              {t("Sampaikan saran, masukan, atau laporkan bug/kendala yang kamu temui.")}
            </p>
            <LaporForm />
          </div>

          <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-heading text-lg text-foreground">
              <Clock className="h-4 w-4 text-primary" />
              {t("Riwayat Laporan")}
            </h2>
            <FeedbackHistoryTable items={history} />
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-blue-300/50 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-950/20">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              {t("Informasi Penting")}
            </h2>
            <ul className="flex flex-col gap-2.5 text-xs text-foreground">
              {REPORT_TIPS.map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                  {t(tip)}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald-300/50 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/20">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
              <Headphones className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t("Butuh Bantuan Cepat?")}
            </h2>
            <p className="mb-3 text-xs text-muted-foreground">
              {t("Untuk kendala mendesak, kamu juga bisa menghubungi admin lewat email.")}
            </p>
            <a
              href={`mailto:${REPORT_ADMIN_EMAIL}`}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-300/60 bg-background px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
            >
              <Mail className="h-3.5 w-3.5" />
              {REPORT_ADMIN_EMAIL}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

function initials(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/** Perwalian's own take on "Profil" — a bimbingan/thesis student's profile
 * page shows thesis-specific fields (judul skripsi, dosen pembimbing, …)
 * and lets the student edit some of them; a Perwalian account has neither —
 * just NIM/angkatan/SKS handed down from the allow-list approval, so this is
 * a read-only info card instead. */
function ProfilePanel({
  student,
  name,
  email,
  t,
}: {
  student: Student;
  name: string;
  email: string;
  t: TFunction;
}) {
  const rows: { icon: IconType; label: string; value: string }[] = [
    { icon: ClipboardList, label: t("NIM"), value: student.nim },
    { icon: Mail, label: t("Email"), value: email },
    { icon: GraduationCap, label: t("Angkatan"), value: String(student.angkatan) },
    {
      icon: CalendarDays,
      label: t("Beban SKS"),
      value: student.sks !== null ? t("{sks} SKS", { sks: student.sks }) : t("Belum tersedia"),
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-background p-6 shadow-sm">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-muted text-lg font-semibold text-foreground">
            {initials(name) || "?"}
          </span>
          <div>
            <h2 className="font-heading text-xl text-foreground">{name}</h2>
            <p className="text-sm text-muted-foreground">
              {t("NIM")} {student.nim}
            </p>
          </div>
        </div>

        <SettingsCard
          icon={UserRound}
          title={t("Informasi Profil")}
          description={t("Data akun perwalian kamu.")}
        >
          {rows.map((row) => (
            <SettingsRow
              key={row.label}
              icon={row.icon}
              title={row.label}
              description=""
              trailing={<span className="text-sm font-semibold text-foreground">{row.value}</span>}
            />
          ))}
        </SettingsCard>
      </div>

      <div className="rounded-2xl border border-blue-300/50 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-950/20">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
          <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          {t("Informasi Profil")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t(
            "Data ini dikelola oleh admin perwalian dan diambil dari data pengajuan yang disetujui. Jika ada kesalahan, hubungi admin.",
          )}
        </p>
      </div>
    </div>
  );
}

function SettingsPanel({ settings, t }: { settings: AccountSettings | null; t: TFunction }) {
  if (!settings) {
    return (
      <section className={styles.infoCard}>
        <p>{t("Pengaturan belum bisa dimuat. Coba muat ulang halaman.")}</p>
      </section>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_340px]">
      <SettingsCard
        icon={Lock}
        title={t("Akun & Keamanan")}
        description={t("Kelola keamanan akun dan akses login kamu.")}
      >
        <SettingsRow
          icon={Mail}
          title={t("Verifikasi Email")}
          description={t("Email dari akun Google yang kamu pakai login.")}
          trailing={
            <SettingsBadge tone={settings.emailVerified ? "success" : "muted"}>
              {settings.emailVerified ? t("Terverifikasi") : t("Belum terverifikasi")}
            </SettingsBadge>
          }
        />
        <MfaSettings initial={settings.mfa} email={settings.email} />
        <SettingsRow
          icon={UserRound}
          title={t("Sesi Login Aktif")}
          description={t("Lihat dan kelola perangkat yang sedang login.")}
          href="/perwalian-mhs-ifa?view=sessions"
          chevron
          trailing={
            <span className="text-xs text-muted-foreground">
              {t("{count} aktif", { count: settings.activeSessionCount })}
            </span>
          }
        />
      </SettingsCard>

      <SettingsCard
        icon={CalendarDays}
        title={t("Preferensi Aplikasi")}
        description={t("Atur tampilan sesuai kebutuhan.")}
      >
        <ThemePreference />
        <LanguagePreference />
      </SettingsCard>

      <aside className="flex flex-col gap-6 xl:col-start-3 xl:row-span-2 xl:row-start-1">
        <div className="rounded-2xl border border-blue-300/50 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-950/20">
          <h2 className="mb-3 flex items-center gap-2 font-heading text-lg text-foreground">
            <Info className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden />
            {t("Informasi Pengaturan")}
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">
            {t(
              "Pengaturan di halaman ini hanya berlaku untuk preferensi akun kamu sebagai pengguna.",
            )}
          </p>
          <p className="text-sm text-muted-foreground">
            {t(
              "Data perwalian seperti NIM, angkatan, dan beban SKS tetap dikelola oleh admin perwalian.",
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-300/50 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/20">
          <h2 className="mb-3 flex items-center gap-2 font-heading text-lg text-foreground">
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden />
            {t("Tips Keamanan Akun")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(
              "Aktifkan Multi-Factor Authentication (MFA) untuk keamanan akun yang lebih baik. Selalu pastikan email kamu tetap aktif agar tidak ketinggalan informasi penting.",
            )}
          </p>
        </div>
      </aside>
    </div>
  );
}

function SessionsPanel({
  sessions,
  locale,
  t,
}: {
  sessions: ActiveSession[] | null;
  locale: Locale;
  t: TFunction;
}) {
  if (!sessions) {
    return (
      <section className={styles.infoCard}>
        <p>{t("Gagal memuat daftar sesi. Coba muat ulang halaman.")}</p>
      </section>
    );
  }
  return (
    <SessionsList
      sessions={sessions.map((item) => ({
        ...item,
        createdLabel: formatDateTime(locale, item.createdAt),
        lastSeenLabel: formatDateTime(locale, item.lastSeenAt),
      }))}
    />
  );
}

type IconType = typeof MessageCircle;

type GuideEntry = {
  id: string;
  category: string;
  tag: string;
  title: string;
  description: string;
  icon: IconType;
  tone: "blue" | "violet" | "mint" | "peach";
  points: string[];
};

function getGuideEntries(t: TFunction): GuideEntry[] {
  return [
    {
      id: "krs",
      category: "krs",
      tag: "KRS",
      title: t("Panduan Pengisian KRS"),
      description: t("Panduan langkah demi langkah mengisi KRS melalui sistem akademik."),
      icon: ClipboardList,
      tone: "blue",
      points: [
        t("Siapkan daftar mata kuliah sesuai kurikulum dan semester aktif."),
        t("Periksa prasyarat, kuota, serta kemungkinan bentrok jadwal."),
        t("Konsultasikan beban studi dengan dosen wali jika diperlukan."),
        t("Simpan dan periksa kembali status KRS pada sistem akademik resmi."),
      ],
    },
    {
      id: "schedule",
      category: "schedule",
      tag: t("Jadwal"),
      title: t("Cara Melihat Jadwal Kuliah"),
      description: t("Pelajari cara mengecek dan memahami jadwal kuliah yang sudah diambil."),
      icon: CalendarDays,
      tone: "violet",
      points: [
        t("Buka jadwal pada sistem akademik resmi."),
        t("Pastikan kelas, hari, jam, dan ruang sudah sesuai."),
        t("Periksa kembali jadwal setelah ada pengumuman perubahan kelas."),
      ],
    },
    {
      id: "consultation",
      category: "advising",
      tag: t("Perwalian"),
      title: t("Prosedur Konsultasi Dosen Wali"),
      description: t("Panduan melakukan konsultasi dengan dosen wali melalui sistem."),
      icon: UsersRound,
      tone: "mint",
      points: [
        t("Siapkan topik dan data akademik yang ingin dikonsultasikan."),
        t("Gunakan kanal dan jadwal konsultasi yang diumumkan dosen wali."),
        t("Catat hasil konsultasi dan tindak lanjut yang disepakati."),
      ],
    },
    {
      id: "course-change",
      category: "academic",
      tag: t("Akademik"),
      title: t("Aturan Perubahan Mata Kuliah"),
      description: t("Informasi umum mengenai perubahan kelas atau mata kuliah."),
      icon: RefreshCw,
      tone: "peach",
      points: [
        t("Periksa periode perubahan KRS yang berlaku."),
        t("Pastikan perubahan tidak melanggar prasyarat atau batas beban studi."),
        t("Konfirmasikan perubahan melalui sistem akademik dan pihak terkait."),
      ],
    },
  ];
}

function GuidePanel({ filter, guideId, t }: { filter: string; guideId: string; t: TFunction }) {
  const filters = [
    { value: "all", label: t("Semua") },
    { value: "krs", label: "KRS" },
    { value: "schedule", label: t("Jadwal") },
    { value: "advising", label: t("Perwalian") },
    { value: "academic", label: t("Akademik") },
    { value: "system", label: t("Sistem") },
  ];
  const guides = getGuideEntries(t);
  const visibleGuides =
    filter === "all" ? guides : guides.filter((guide) => guide.category === filter);
  const faqs = [
    {
      question: t("Bagaimana cara mengisi KRS?"),
      answer: t(
        "Gunakan sistem akademik resmi, pilih mata kuliah sesuai kurikulum, periksa prasyarat dan bentrok jadwal, lalu simpan dan pastikan status KRS berhasil.",
      ),
    },
    {
      question: t("Kapan jadwal perwalian dibuka?"),
      answer: t("Ikuti jadwal resmi yang diumumkan program studi, fakultas, atau dosen wali."),
    },
    {
      question: t("Bagaimana jika mata kuliah bentrok?"),
      answer: t(
        "Jangan finalisasi pilihan yang bentrok. Siapkan alternatif kelas dan konsultasikan dengan dosen wali atau bagian akademik.",
      ),
    },
    {
      question: t("Bagaimana melihat chat tersimpan?"),
      answer: t("Buka menu Chat Tersimpan pada dashboard Perwalian."),
    },
    {
      question: t("Apa yang dilakukan jika KRS tidak bisa disimpan?"),
      answer: t(
        "Periksa pesan validasi, koneksi, prasyarat, dan kuota. Jika tetap gagal, simpan bukti kendala dan hubungi bagian akademik.",
      ),
    },
  ];

  return (
    <section className={styles.guidePanel} aria-label={t("Daftar panduan dan FAQ")}>
      <div className={styles.historyToolbar}>
        <div className={styles.historySearch} title={t("Pencarian panduan belum tersedia.")}>
          <Search size={19} aria-hidden="true" />
          <input
            type="search"
            disabled
            placeholder={t("Cari panduan atau pertanyaan...")}
            aria-label={t("Cari panduan atau pertanyaan")}
          />
        </div>
        <div className={styles.historyFilters} aria-label={t("Filter panduan")}>
          {filters.map(({ value, label }) => (
            <Link
              key={value}
              href={{ pathname: "/perwalian-mhs-ifa", query: { view: "guide", filter: value } }}
              className={`${styles.filterPill} ${filter === value ? styles.filterActive : ""}`}
              aria-current={filter === value ? "true" : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      <div className={styles.guideSectionHeading}>
        <h2>{t("Panduan Populer")}</h2>
      </div>
      {visibleGuides.length ? (
        <div className={styles.guideGrid}>
          {visibleGuides.map((guide) => {
            const Icon = guide.icon;
            const selected = guide.id === guideId;
            return (
              <article
                key={guide.id}
                className={`${styles.guideCard} ${selected ? styles.guideCardSelected : ""}`}
              >
                <span className={`${styles.guideCardIcon} ${styles[`guideTone${guide.tone}`]}`}>
                  <Icon size={25} aria-hidden="true" />
                </span>
                <div className={styles.guideCardBody}>
                  <h3>{guide.title}</h3>
                  <span className={styles.guideTag}>{guide.tag}</span>
                  <p>{guide.description}</p>
                  <Link
                    href={{
                      pathname: "/perwalian-mhs-ifa",
                      query: { view: "guide", filter, guide: guide.id },
                    }}
                    className={styles.guideOpenButton}
                    aria-current={selected ? "true" : undefined}
                  >
                    {t("Lihat detail")}
                    <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className={styles.guideNoResults}>
          <CircleHelp size={28} aria-hidden="true" />
          <p>{t("Belum ada panduan pada kategori ini.")}</p>
        </div>
      )}

      <div className={styles.guideSectionHeading}>
        <h2>{t("Pertanyaan yang Sering Diajukan")}</h2>
      </div>
      <div className={styles.faqList}>
        {faqs.map((faq, index) => (
          <details key={faq.question} className={styles.faqItem} open={index === 0}>
            <summary>
              <span>{index + 1}</span>
              <strong>{faq.question}</strong>
              <ChevronDown size={17} aria-hidden="true" />
            </summary>
            <p>{faq.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function GuideDetails({ guideId, t }: { guideId: string; t: TFunction }) {
  const guides = getGuideEntries(t);
  const guide = guides.find((item) => item.id === guideId) ?? guides[0];
  const Icon = guide.icon;

  return (
    <>
      <section id="panduan-detail" className={styles.guideDetailCard}>
        <h2>{t("Detail Panduan / FAQ")}</h2>
        <div className={styles.guideDetailHeading}>
          <span className={`${styles.guideCardIcon} ${styles[`guideTone${guide.tone}`]}`}>
            <Icon size={26} aria-hidden="true" />
          </span>
          <span>
            <strong>{guide.title}</strong>
            <small>{guide.tag}</small>
          </span>
        </div>
        <p className={styles.guideDetailDescription}>{guide.description}</p>
        <h3>{t("Poin Penting dalam Panduan Ini")}</h3>
        <ol className={styles.guidePoints}>
          {guide.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ol>
        <div className={styles.guideDetailActions}>
          <a href="#panduan-detail" className={styles.guidePrimaryAction}>
            <ExternalLink size={16} aria-hidden="true" />
            {t("Buka Panduan")}
          </a>
          <button type="button" disabled title={t("Dokumen PDF belum tersedia.")}>
            <Download size={16} aria-hidden="true" />
            {t("Unduh PDF")}
          </button>
          <Link href="/contact">
            <Headphones size={16} aria-hidden="true" />
            {t("Hubungi Bantuan")}
          </Link>
        </div>
      </section>
      <section className={styles.guideTopicsCard}>
        <h2>{t("Topik Populer")}</h2>
        <div className={styles.guideTopicsList}>
          {[
            { category: "krs", label: "KRS", icon: ClipboardList },
            { category: "schedule", label: t("Jadwal Kuliah"), icon: CalendarDays },
            { category: "advising", label: t("Konsultasi"), icon: UsersRound },
            { category: "system", label: t("Kendala Sistem"), icon: AlertTriangle },
          ].map(({ category, label, icon: TopicIcon }) => (
            <Link
              key={category}
              href={{ pathname: "/perwalian-mhs-ifa", query: { view: "guide", filter: category } }}
            >
              <span>
                <TopicIcon size={16} aria-hidden="true" />
              </span>
              <strong>{label}</strong>
              <ChevronRight size={15} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
