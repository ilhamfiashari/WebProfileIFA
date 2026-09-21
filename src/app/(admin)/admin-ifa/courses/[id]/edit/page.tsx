import { getCourseAny } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { notFound, redirect } from "next/navigation";
import { CourseForm } from "../../CourseForm";
import { TranslationEditor } from "../../../_shared/TranslationEditor";

export default async function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const item = await getCourseAny(token, id);

  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Edit course</h1>
      <CourseForm
        id={item.id}
        initial={{
          name: item.name,
          institution: item.institution || "",
          description: item.description || "",
          image: item.image || "",
          classification: item.classification || "Pilihan",
          order: String(item.order),
          published: item.published,
        }}
      />
      <TranslationEditor entity="course" id={item.id} />
    </div>
  );
}
