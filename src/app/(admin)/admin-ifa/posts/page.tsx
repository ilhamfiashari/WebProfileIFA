import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { PlusIcon } from "@/icons";
import { getBlogSubscribersOverview, listAllPosts } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { ContentTable } from "../_shared/ContentTable";

export default async function AdminPostsPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  const [posts, overview] = await Promise.all([
    listAllPosts(token!),
    getBlogSubscribersOverview(token!),
  ]);

  const activeSubscribers = overview?.summary.activeSubscribers ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Posts")}</>} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin-ifa/subscribers"
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-theme-xs transition hover:border-brand-300 hover:text-brand-600 dark:border-gray-800 dark:bg-white/3 dark:text-gray-300 dark:hover:text-brand-400"
        >
          <MailCheck className="size-4 text-brand-500" />
          <span>{t("Subscriber Blog ({count} aktif)", { count: activeSubscribers })}</span>
        </Link>
        <Link
          href="/admin-ifa/posts/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          {t("New post")}
        </Link>
      </div>
      <ContentTable kind="posts" items={posts} />
    </div>
  );
}
