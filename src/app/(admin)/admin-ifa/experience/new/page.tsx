import { getT } from "@/i18n/server";
import { ExperienceForm } from "../ExperienceForm";

export default async function NewExperiencePage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        {t("New experience")}
      </h1>
      <ExperienceForm />
    </div>
  );
}
