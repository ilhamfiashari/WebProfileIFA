import { notFound } from "next/navigation";
import { getAdminToken } from "@/lib/adminAuth";
import { getCourseAny } from "@/lib/adminApi";
import { CourseForm } from "../../CourseForm";

export default async function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getAdminToken();
  const item = await getCourseAny(token!, id);

  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Edit course</h1>
      <CourseForm
        id={item.id}
        initial={{
          name: item.name,
          code: item.code || "",
          semester: item.semester || "",
          description: item.description || "",
          order: String(item.order),
          published: item.published,
        }}
      />
    </div>
  );
}
