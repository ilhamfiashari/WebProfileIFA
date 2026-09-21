import { getAdminToken } from "@/lib/adminAuth";
import { getCourseAny, getCourseMaterialAny } from "@/lib/adminApi";
import { notFound, redirect } from "next/navigation";
import { MaterialForm } from "../../MaterialForm";
import { materialInitialValues } from "../../material-defaults";
import { TranslationEditor } from "../../../../../_shared/TranslationEditor";

export default async function EditCourseMaterialPage({
  params,
}: {
  params: Promise<{ id: string; materialId: string }>;
}) {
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
      <div>
        <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
          Edit materi pertemuan {material.meetingNumber}
        </h1>
        <p className="mt-1 text-sm text-gray-500">{course.name}</p>
      </div>
      <MaterialForm
        courseId={id}
        materialId={material.id}
        initial={materialInitialValues(course.name, material)}
      />
      <TranslationEditor entity="courseMaterial" id={material.id} />
    </div>
  );
}
