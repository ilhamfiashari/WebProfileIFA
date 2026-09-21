import { getT } from "@/i18n/server";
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
  getSiteUsersSummary,
  getVisitorAnalytics,
  listAllCertifications,
  listAllCourses,
  listAllEducation,
  listAllExperience,
  listAllPosts,
  listAllProjects,
  listAllSkills,
  listMessages,
} from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { VisitorAnalytics } from "./VisitorAnalytics";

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

export default async function AdminDashboardPage() {
  const { t } = await getT();
  const token = await getAdminToken();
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
  ]);

  const publishedPosts = posts.filter((p) => p.published).length;
  const publishedProjects = projects.filter((p) => p.published).length;

  return (
    <div className="flex min-w-0 max-w-full flex-col gap-6">
      <div>
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
          {t("Dashboard")}
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t("Overview of your site content.")}
        </p>
      </div>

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

      <VisitorAnalytics data={visitorAnalytics} />

      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3 md:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            {t("Recent messages")}
          </h3>
          <Link
            href="/admin-ifa/messages"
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
                className="flex flex-col gap-1 rounded-lg border border-gray-100 p-3 dark:border-gray-800 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="sm:w-44 sm:shrink-0">
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">{m.name}</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500">{m.email}</p>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {m.message.length > 140 ? `${m.message.slice(0, 140)}…` : m.message}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
