import { getT } from "@/i18n/server";
import { BookOpen } from "lucide-react";
import { AdminFormHeader } from "../../_shared/AdminFormHeader";
import { CourseForm } from "../CourseForm";

export default async function NewCoursePage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <AdminFormHeader
        icon={BookOpen}
        title={t("Mata kuliah baru")}
        description={t("Tambahkan mata kuliah baru untuk ditampilkan di situs publik.")}
      />
      <CourseForm />
    </div>
  );
}
