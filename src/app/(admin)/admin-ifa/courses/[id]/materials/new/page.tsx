import { getT } from "@/i18n/server";
import { getCourseAny, listCourseMaterials } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { notFound, redirect } from "next/navigation";
import { MaterialForm } from "../MaterialForm";

export default async function NewCourseMaterialPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { t } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const [course, materials] = await Promise.all([
    getCourseAny(token, id),
    listCourseMaterials(token, id),
  ]);
  if (!course) notFound();
  const nextMeeting =
    materials.reduce((highest, item) => Math.max(highest, item.meetingNumber), 0) + 1;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
          {t("Tambah materi")}
        </h1>
        <p className="mt-1 text-sm text-gray-500">{course.name}</p>
      </div>
      <MaterialForm courseId={id} initial={{ meetingNumber: String(nextMeeting) }} />
    </div>
  );
}
