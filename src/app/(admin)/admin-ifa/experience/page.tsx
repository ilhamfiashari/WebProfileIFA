import Link from "next/link";
import { getAdminToken } from "@/lib/adminAuth";
import { listAllExperience } from "@/lib/adminApi";
import { ExperienceTable } from "./ExperienceTable";
import { PlusIcon } from "@/icons";

export default async function AdminExperiencePage() {
  const token = await getAdminToken();
  const items = await listAllExperience(token!);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Experience</h1>
        <Link
          href="/admin-ifa/experience/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          New
        </Link>
      </div>
      <ExperienceTable items={items} />
    </div>
  );
}
