import { getT } from "@/i18n/server";
import { EducationForm } from "../EducationForm";

export default async function NewEducationPage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        {t("New education entry")}
      </h1>
      <EducationForm />
    </div>
  );
}
