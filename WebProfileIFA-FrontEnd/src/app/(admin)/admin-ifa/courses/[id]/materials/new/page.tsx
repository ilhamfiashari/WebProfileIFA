import { getT } from "@/i18n/server";
import { getCourseAny, listCourseMaterials } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { FileText } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { AdminFormHeader } from "../../../../_shared/AdminFormHeader";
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
      <AdminFormHeader icon={FileText} title={t("Tambah materi")} description={course.name} />
      <MaterialForm courseId={id} initial={{ meetingNumber: String(nextMeeting) }} />
    </div>
  );
}
