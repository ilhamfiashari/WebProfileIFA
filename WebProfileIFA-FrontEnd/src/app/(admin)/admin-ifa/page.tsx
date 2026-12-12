import { type Locale, intlTag } from "@/i18n/config";
import { getT } from "@/i18n/server";
import { DashboardWelcomeHero } from "@/components/dashboard/DashboardWelcomeHero";
import {
  BoxCubeIcon,
  ChatIcon,
  CheckCircleIcon,
  DocsIcon,
  FolderIcon,
  GroupIcon,
  ListIcon,
  PageIcon,
  TaskIcon,
  UserCircleIcon,
} from "@/icons";
import {
  type AdminActivityLogEntry,
  getRecentActivity,
  getSiteUsersSummary,
  getThesisDashboardSummary,
  getVisitorAnalytics,
  listAllCertifications,
  listAllCourses,
  listAllEducation,
  listAllExperience,
  listAllPosts,
  listAllProjects,
  listAllSkills,
  listCommentsForAdmin,
  listFeedbackReports,
  listMessages,
  listPerwalianRequests,
  listPlagiarismChecks,
  listThesisApprovalLettersForAdmin,
  listThesisLogbooksForAdmin,
  listThesisStudentRequests,
} from "@/lib/adminApi";
import { getAdminToken, getAdminUser } from "@/lib/adminAuth";
import {
  AlertTriangle,
  Database,
  FileCheck2,
  FileSignature,
  FileText,
  MessageSquare,
  Monitor,
  PenSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import type { DriveStep } from "driver.js";
import Link from "next/link";
import { AdminPageTour } from "./_shared/AdminPageTour";
import { VisitorAnalytics } from "./VisitorAnalytics";
import { activityDetail, activityTitle } from "./activity-logs/describe";

function StatCard({
  label,
  value,
  sub,
  href,
  icon,
}: {
  label: string;
  value: number;
  sub: string;
  href: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      // This whole grid of cards is on-screen the moment the dashboard
      // mounts, so default prefetching would fire an RSC request — each
      // running that page's own backend calls — for all of them right as
      // the dashboard is also loading, on every single admin login. A plain
      // click-through navigation is a fine trade against doing ~15x the
      // backend work on every login.
      prefetch={false}
      className="rounded-2xl border border-gray-200 bg-white p-5 transition hover:border-brand-300 dark:border-gray-800 dark:bg-white/3 md:p-6"
    >
      <div className="flex items-center justify-center w-12 h-12 bg-gray-100 rounded-xl dark:bg-gray-800">
        {icon}
      </div>
      <div className="mt-5">
        <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
        <h4 className="mt-2 font-bold text-gray-800 text-title-sm dark:text-white/90">{value}</h4>
        <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">{sub}</p>
      </div>
    </Link>
  );
}

/** A count that only matters once it's above zero — grey and quiet at 0,
 * red and worth a click once something is actually waiting. The icon badge
 * gets a soft pulsing ring (not the whole card) so it reads as "new" without
 * being obnoxious. */
function AttentionCard({
  icon: Icon,
  label,
  count,
  href,
}: {
  icon: React.ElementType;
  label: string;
  count: number;
  href: string;
}) {
  const needsAttention = count > 0;
  return (
    <Link
      href={href}
      // See StatCard above — same reasoning, same fix.
      prefetch={false}
      className={`flex items-center gap-3 rounded-2xl border p-4 transition ${
        needsAttention
          ? "border-error-200 bg-error-50 hover:border-error-300 dark:border-error-500/30 dark:bg-error-500/10"
          : "border-gray-200 bg-white hover:border-brand-300 dark:border-gray-800 dark:bg-white/3"
      }`}
    >
      <span
        className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
          needsAttention
            ? "bg-error-100 text-error-600 dark:bg-error-500/20 dark:text-error-400"
            : "bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-400"
        }`}
      >
        {needsAttention && (
          <span className="absolute inset-0 animate-ping rounded-full bg-error-400/50 [animation-duration:2.2s]" />
        )}
        <Icon className="relative h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xl font-bold text-gray-800 dark:text-white/90">{count}</p>
        <p className="truncate text-xs text-gray-500 dark:text-gray-400">{label}</p>
      </div>
    </Link>
  );
}

function QuickAction({
  icon: Icon,
  label,
  href,
}: {
  icon: React.ElementType;
  label: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      // See StatCard above — same reasoning, same fix.
      prefetch={false}
      className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:border-brand-300 hover:text-brand-600 dark:border-gray-700 dark:text-gray-300 dark:hover:text-brand-400"
    >
      <Icon className="h-4 w-4" />
      {label}
    </Link>
  );
}

const ACTIVITY_TONES: Record<string, { icon: React.ElementType; className: string }> = {
  auth: { icon: UserCheck, className: "bg-success-50 text-success-600 dark:bg-success-500/15" },
  content: {
    icon: FileText,
    className: "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15",
  },
  academic: { icon: Database, className: "bg-brand-50 text-brand-600 dark:bg-brand-500/15" },
  settings: { icon: Monitor, className: "bg-warning-50 text-warning-600 dark:bg-warning-500/15" },
  security: { icon: ShieldAlert, className: "bg-error-50 text-error-600 dark:bg-error-500/15" },
};

function formatActivityTime(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

export default async function AdminDashboardPage() {
  const { t, locale } = await getT();
  const [token, adminUser] = await Promise.all([getAdminToken(), getAdminUser()]);
  const [
    posts,
    projects,
    education,
    experience,
    skills,
    courses,
    certifications,
    messages,
    visitorAnalytics,
    siteUsersSummary,
    bimbingan,
    pendingRequests,
    perwalianRequests,
    plagiarismChecks,
    feedbackReports,
    pendingComments,
    recentActivity,
    logbooks,
    approvalLetters,
  ] = await Promise.all([
    listAllPosts(token!),
    listAllProjects(token!),
    listAllEducation(token!),
    listAllExperience(token!),
    listAllSkills(token!),
    listAllCourses(token!),
    listAllCertifications(token!),
    listMessages(token!),
    getVisitorAnalytics(token!),
    getSiteUsersSummary(token!),
    getThesisDashboardSummary(token!),
    listThesisStudentRequests(token!, "Pending"),
    listPerwalianRequests(token!),
    listPlagiarismChecks(token!),
    listFeedbackReports(token!),
    listCommentsForAdmin(token!, "Pending"),
    getRecentActivity(token!, 6),
    listThesisLogbooksForAdmin(token!),
    listThesisApprovalLettersForAdmin(token!),
  ]);

  const publishedPosts = posts.filter((p) => p.published).length;
  const publishedProjects = projects.filter((p) => p.published).length;
  const pendingPerwalianCount = perwalianRequests.filter((r) => r.status === "Pending").length;
  const unresolvedPlagiarismCount = plagiarismChecks.filter((c) => c.status !== "Disetujui").length;
  const newReportsCount = feedbackReports.filter((r) => r.status === "Baru").length;
  const pendingLogbooksCount = logbooks.filter((item) => item.status === "Menunggu").length;
  const pendingApprovalLettersCount = approvalLetters.filter(
    (item) => item.status === "Menunggu",
  ).length;

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=admin-quick-actions]",
      popover: {
        title: t("Aksi cepat"),
        description: t(
          "Jalan pintas untuk tugas yang paling sering dilakukan — tulis artikel, kirim pengumuman, atau kelola mahasiswa.",
        ),
      },
    },
    {
      element: "[data-tour=admin-perlu-perhatian]",
      popover: {
        title: t("Perlu Perhatian"),
        description: t(
          "Semua yang butuh tindakan kamu ada di sini: komentar yang perlu dimoderasi, laporan baru, sampai logbook yang menunggu validasi.",
        ),
      },
    },
    {
      element: "[data-tour=admin-bimbingan-summary]",
      popover: {
        title: t("Ringkasan Bimbingan"),
        description: t(
          "Sekilas tentang jumlah mahasiswa bimbingan, jadwal minggu ini, dan siapa yang perlu di-follow-up.",
        ),
      },
    },
    {
      element: "[data-tour=admin-ringkasan-konten]",
      popover: {
        title: t("Ringkasan Konten"),
        description: t(
          "Statistik pengunjung dan konten website — klik kartu mana pun untuk masuk ke halaman terkait.",
        ),
      },
    },
  ];

  return (
    <div className="flex min-w-0 max-w-full flex-col gap-6">
      <AdminPageTour pageKey="admin-dashboard" steps={tourSteps} />
      <DashboardWelcomeHero
        animatedSky
        name={adminUser?.username ?? t("Admin")}
        eyebrow={t("Panel Admin IFA")}
        description={t(
          "Pantau layanan akademik, konten website, dan aktivitas yang membutuhkan perhatian Anda.",
        )}
        facts={[
          { label: t("Mahasiswa bimbingan"), value: String(bimbingan?.totalStudents ?? 0) },
          { label: t("Pengajuan menunggu"), value: String(pendingRequests.length) },
          { label: t("Konten dipublikasikan"), value: String(publishedPosts + publishedProjects) },
        ]}
        locale={locale}
      />

      <div className="flex flex-wrap items-center justify-end gap-2" data-tour="admin-quick-actions">
        <div className="flex flex-wrap gap-2">
          <QuickAction icon={PenSquare} label={t("Tulis Artikel")} href="/admin-ifa/posts/new" />
          <QuickAction icon={Send} label={t("Kirim Pengumuman")} href="/admin-ifa/announcements" />
          <QuickAction
            icon={Users}
            label={t("Kelola Mahasiswa")}
            href="/admin-ifa/bimbingan/mahasiswa"
          />
        </div>
      </div>

      <div data-tour="admin-perlu-perhatian">
        <h2 className="mb-3 text-sm font-semibold text-gray-500 dark:text-gray-400">
          {t("Perlu Perhatian")}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <AttentionCard
            icon={MessageSquare}
            label={t("Komentar menunggu moderasi")}
            count={pendingComments.length}
            href="/admin-ifa/comments"
          />
          <AttentionCard
            icon={AlertTriangle}
            label={t("Laporan baru")}
            count={newReportsCount}
            href="/admin-ifa/laporan"
          />
          <AttentionCard
            icon={UserPlus}
            label={t("Permintaan pendaftaran")}
            count={pendingRequests.length}
            href="/admin-ifa/bimbingan/permintaan"
          />
          <AttentionCard
            icon={ShieldCheck}
            label={t("Cek plagiarisme")}
            count={unresolvedPlagiarismCount}
            href="/admin-ifa/bimbingan/plagiarisme"
          />
          <AttentionCard
            icon={UserPlus}
            label={t("Pengajuan perwalian")}
            count={pendingPerwalianCount}
            href="/admin-ifa/chatbot-perwalian?tab=mahasiswa"
          />
          <AttentionCard
            icon={FileCheck2}
            label={t("Logbook menunggu validasi")}
            count={pendingLogbooksCount}
            href="/admin-ifa/bimbingan/logbook"
          />
          <AttentionCard
            icon={FileSignature}
            label={t("Surat persetujuan menunggu validasi")}
            count={pendingApprovalLettersCount}
            href="/admin-ifa/bimbingan/persetujuan"
          />
        </div>
      </div>

      <div
        className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3 md:p-6"
        data-tour="admin-bimbingan-summary"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            {t("Bimbingan")}
          </h3>
          <Link
            href="/admin-ifa/bimbingan"
            prefetch={false}
            className="text-sm font-medium text-brand-500 hover:text-brand-600"
          >
            {t("Lihat Semua")}
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {(
            [
              [t("Total Mahasiswa"), bimbingan?.totalStudents ?? 0],
              [t("Jadwal Minggu Ini"), bimbingan?.weekScheduleCount ?? 0],
              [t("Perlu Follow-up"), bimbingan?.followUpCount ?? 0],
              [t("Siap Sidang Akhir"), bimbingan?.readyForDefenseCount ?? 0],
            ] as [string, number][]
          ).map(([label, value]) => (
            <div key={label}>
              <p className="text-2xl font-bold text-gray-800 dark:text-white/90">{value}</p>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <div data-tour="admin-ringkasan-konten">
        <h2 className="mb-3 text-sm font-semibold text-gray-500 dark:text-gray-400">
          {t("Ringkasan Konten")}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 md:gap-6">
          <StatCard
            label={t("Visitors")}
            value={visitorAnalytics?.summary.totalVisits ?? 0}
            sub={t("{count} unique IP addresses", {
              count: visitorAnalytics?.summary.uniqueVisitors ?? 0,
            })}
            href="#visitor-analytics"
            icon={<GroupIcon className="text-gray-800 size-6 dark:text-white/90" />}
          />
          <StatCard
            label={t("Posts")}
            value={posts.length}
            sub={t("{published} published, {draft} draft", {
              published: publishedPosts,
              draft: posts.length - publishedPosts,
            })}
            href="/admin-ifa/posts"
            icon={<DocsIcon className="text-gray-800 size-6 dark:text-white/90" />}
          />
          <StatCard
            label={t("Projects")}
            value={projects.length}
            sub={t("{published} published, {draft} draft", {
              published: publishedProjects,
              draft: projects.length - publishedProjects,
            })}
            href="/admin-ifa/projects"
            icon={<BoxCubeIcon className="text-gray-800 size-6 dark:text-white/90" />}
          />
          <StatCard
            label={t("Site users")}
            value={siteUsersSummary?.totalUsers ?? 0}
            sub={t("{week} baru minggu ini, {today} baru hari ini", {
              week: siteUsersSummary?.newUsersThisWeek ?? 0,
              today: siteUsersSummary?.newUsersToday ?? 0,
            })}
            href="/admin-ifa/site-users"
            icon={<UserCircleIcon className="text-gray-800 size-6 dark:text-white/90" />}
          />
          <StatCard
            label={t("Contact messages")}
            value={messages.length}
            sub={t("Sent via the public contact form")}
            href="/admin-ifa/messages"
            icon={<ChatIcon className="text-gray-800 size-6 dark:text-white/90" />}
          />
          <StatCard
            label={t("Education")}
            value={education.length}
            sub={t("Degrees shown on the public site")}
            href="/admin-ifa/education"
            icon={<PageIcon className="text-gray-800 size-6 dark:text-white/90" />}
          />
          <StatCard
            label={t("Experience")}
            value={experience.length}
            sub={t("Roles shown on the public site")}
            href="/admin-ifa/experience"
            icon={<TaskIcon className="text-gray-800 size-6 dark:text-white/90" />}
          />
          <StatCard
            label={t("Skills")}
            value={skills.length}
            sub={t("Skills shown on the public site")}
            href="/admin-ifa/skills"
            icon={<ListIcon className="text-gray-800 size-6 dark:text-white/90" />}
          />
          <StatCard
            label={t("Courses")}
            value={courses.length}
            sub={t("Courses shown on the public site")}
            href="/admin-ifa/courses"
            icon={<FolderIcon className="text-gray-800 size-6 dark:text-white/90" />}
          />
          <StatCard
            label={t("Certifications")}
            value={certifications.length}
            sub={t("Certifications shown on the public site")}
            href="/admin-ifa/certifications"
            icon={<CheckCircleIcon className="text-gray-800 size-6 dark:text-white/90" />}
          />
        </div>
      </div>

      <VisitorAnalytics data={visitorAnalytics} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3 md:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {t("Aktivitas Terbaru")}
            </h3>
            <Link
              href="/admin-ifa/activity-logs"
              prefetch={false}
              className="text-sm font-medium text-brand-500 hover:text-brand-600"
            >
              {t("Lihat Semua")}
            </Link>
          </div>
          {recentActivity.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">{t("Belum ada aktivitas.")}</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {recentActivity.map((item) => {
                const tone = item.success
                  ? (ACTIVITY_TONES[item.category] ?? ACTIVITY_TONES.settings)
                  : ACTIVITY_TONES.security;
                const Icon = item.success ? tone.icon : ShieldAlert;
                return (
                  <li key={item.id} className="flex items-start gap-3">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tone.className}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                        {activityTitle(item, t)}
                      </p>
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {activityDetail(item, t)}
                        {" · "}
                        {item.actor}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-gray-400">
                      {formatActivityTime(locale, item.createdAt)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3 md:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {t("Recent messages")}
            </h3>
            <Link
              href="/admin-ifa/messages"
              prefetch={false}
              className="text-sm font-medium text-brand-500 hover:text-brand-600"
            >
              {t("View all")}
            </Link>
          </div>
          {messages.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">{t("No messages yet.")}</p>
          ) : (
            <div className="flex flex-col gap-3">
              {messages.slice(0, 5).map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg border border-gray-100 p-3 dark:border-gray-800"
                >
                  <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                    {m.name}
                  </p>
                  <p className="truncate text-xs text-gray-400 dark:text-gray-500">{m.email}</p>
                  <p className="mt-1 truncate text-sm text-gray-500 dark:text-gray-400">
                    {m.message.length > 140 ? `${m.message.slice(0, 140)}…` : m.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
