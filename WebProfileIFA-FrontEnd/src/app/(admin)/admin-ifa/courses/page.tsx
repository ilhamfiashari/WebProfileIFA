import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { listAllCourses } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { CourseTable } from "./CourseTable";

export default async function AdminCoursesPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  const items = await listAllCourses(token!);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Courses")}</>} />
      <CourseTable items={items} />
    </div>
  );
}
