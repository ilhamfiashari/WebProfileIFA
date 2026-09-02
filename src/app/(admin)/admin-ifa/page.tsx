import Link from "next/link";
import { getAdminToken } from "@/lib/adminAuth";
import {
  listAllCertifications,
  listAllCourses,
  listAllEducation,
  listAllExperience,
  listAllPosts,
  listAllProjects,
  listAllSkills,
  listMessages,
  getVisitorAnalytics,
  getSiteUsersSummary,
} from "@/lib/adminApi";
import {
  DocsIcon,
  BoxCubeIcon,
  ChatIcon,
  PageIcon,
  TaskIcon,
  ListIcon,
  FolderIcon,
  CheckCircleIcon,
  GroupIcon,
  UserCircleIcon,
} from "@/icons";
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
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Dashboard</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Overview of your site content.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 md:gap-6">
        <StatCard
          label="Visitors"
          value={visitorAnalytics?.summary.totalVisits ?? 0}
          sub={`${visitorAnalytics?.summary.uniqueVisitors ?? 0} unique IP addresses`}
          href="#visitor-analytics"
          icon={<GroupIcon className="text-gray-800 size-6 dark:text-white/90" />}
        />
        <StatCard
          label="Posts"
          value={posts.length}
          sub={`${publishedPosts} published, ${posts.length - publishedPosts} draft`}
          href="/admin-ifa/posts"
          icon={<DocsIcon className="text-gray-800 size-6 dark:text-white/90" />}
        />
        <StatCard
          label="Projects"
          value={projects.length}
          sub={`${publishedProjects} published, ${projects.length - publishedProjects} draft`}
          href="/admin-ifa/projects"
          icon={<BoxCubeIcon className="text-gray-800 size-6 dark:text-white/90" />}
        />
        <StatCard
          label="Site users"
          value={siteUsersSummary?.totalUsers ?? 0}
          sub={`${siteUsersSummary?.newUsersThisWeek ?? 0} baru minggu ini, ${siteUsersSummary?.newUsersToday ?? 0} baru hari ini`}
          href="/admin-ifa/site-users"
          icon={<UserCircleIcon className="text-gray-800 size-6 dark:text-white/90" />}
        />
        <StatCard
          label="Contact messages"
          value={messages.length}
          sub="Sent via the public contact form"
          href="/admin-ifa/messages"
          icon={<ChatIcon className="text-gray-800 size-6 dark:text-white/90" />}
        />
        <StatCard
          label="Education"
          value={education.length}
          sub="Degrees shown on the public site"
          href="/admin-ifa/education"
          icon={<PageIcon className="text-gray-800 size-6 dark:text-white/90" />}
        />
        <StatCard
          label="Experience"
          value={experience.length}
          sub="Roles shown on the public site"
          href="/admin-ifa/experience"
          icon={<TaskIcon className="text-gray-800 size-6 dark:text-white/90" />}
        />
        <StatCard
          label="Skills"
          value={skills.length}
          sub="Skills shown on the public site"
          href="/admin-ifa/skills"
          icon={<ListIcon className="text-gray-800 size-6 dark:text-white/90" />}
        />
        <StatCard
          label="Courses"
          value={courses.length}
          sub="Courses shown on the public site"
          href="/admin-ifa/courses"
          icon={<FolderIcon className="text-gray-800 size-6 dark:text-white/90" />}
        />
        <StatCard
          label="Certifications"
          value={certifications.length}
          sub="Certifications shown on the public site"
          href="/admin-ifa/certifications"
          icon={<CheckCircleIcon className="text-gray-800 size-6 dark:text-white/90" />}
        />
      </div>

      <VisitorAnalytics data={visitorAnalytics} />

      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3 md:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Recent messages
          </h3>
          <Link
            href="/admin-ifa/messages"
            className="text-sm font-medium text-brand-500 hover:text-brand-600"
          >
            View all
          </Link>
        </div>
        {messages.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">No messages yet.</p>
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
