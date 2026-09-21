import { getT } from "@/i18n/server";
import { PlusIcon } from "@/icons";
import { listAllCourses } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { CourseTable } from "./CourseTable";

export default async function AdminCoursesPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  const items = await listAllCourses(token!);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">{t("Courses")}</h1>
        <Link
          href="/admin-ifa/courses/new"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          {t("New")}
        </Link>
      </div>
      <CourseTable items={items} />
    </div>
  );
}
