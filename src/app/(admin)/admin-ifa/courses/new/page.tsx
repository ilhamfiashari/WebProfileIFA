import { getT } from "@/i18n/server";
import { CourseForm } from "../CourseForm";

export default async function NewCoursePage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        {t("New course")}
      </h1>
      <CourseForm />
    </div>
  );
}
