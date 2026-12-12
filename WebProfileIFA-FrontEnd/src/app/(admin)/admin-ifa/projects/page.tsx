import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { PlusIcon } from "@/icons";
import { listAllProjects } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { ContentTable } from "../_shared/ContentTable";

export default async function AdminProjectsPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  const projects = await listAllProjects(token!);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Projects")}</>} />
      <div className="flex items-center justify-end">
        <Link
          href="/admin-ifa/projects/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          {t("New project")}
        </Link>
      </div>
      <ContentTable kind="projects" items={projects} />
    </div>
  );
}
