import Link from "next/link";
import { getAdminToken } from "@/lib/adminAuth";
import { listAllProjects } from "@/lib/adminApi";
import { ContentTable } from "../_shared/ContentTable";
import { PlusIcon } from "@/icons";

export default async function AdminProjectsPage() {
  const token = await getAdminToken();
  const projects = await listAllProjects(token!);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Projects</h1>
        <Link
          href="/admin-ifa/projects/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          New project
        </Link>
      </div>
      <ContentTable kind="projects" items={projects} />
    </div>
  );
}
