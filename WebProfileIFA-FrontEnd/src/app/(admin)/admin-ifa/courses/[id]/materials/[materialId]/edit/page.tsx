import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { getCourseAny, getCourseMaterialAny } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { notFound, redirect } from "next/navigation";
import { TranslationEditor } from "../../../../../_shared/TranslationEditor";
import { MaterialForm } from "../../MaterialForm";
import { materialInitialValues } from "../../material-defaults";

export default async function EditCourseMaterialPage({
  params,
}: {
  params: Promise<{ id: string; materialId: string }>;
}) {
  const { t } = await getT();
  const { id, materialId } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const [course, material] = await Promise.all([
    getCourseAny(token, id),
    getCourseMaterialAny(token, materialId),
  ]);
  if (!course || !material || material.courseId !== id) notFound();

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title={<>{t("Edit materi pertemuan {n}", { n: material.meetingNumber })}</>}
        description={<>{course.name}</>}
      />
      <MaterialForm
        courseId={id}
        materialId={material.id}
        initial={materialInitialValues(course.name, material)}
        existingFiles={material.files}
      />
      <TranslationEditor entity="courseMaterial" id={material.id} />
    </div>
  );
}
