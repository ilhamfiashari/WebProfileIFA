import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { getCourseAny } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { notFound, redirect } from "next/navigation";
import { TranslationEditor } from "../../../_shared/TranslationEditor";
import { CourseForm } from "../../CourseForm";

export default async function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const item = await getCourseAny(token, id);

  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Edit course")}</>} />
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
