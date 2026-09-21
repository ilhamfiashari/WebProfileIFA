import { getT } from "@/i18n/server";
import { ContentForm } from "../../_shared/ContentForm";

export default async function NewProjectPage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        {t("New project")}
      </h1>
      <ContentForm kind="projects" />
    </div>
  );
}
