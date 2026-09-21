import { getT } from "@/i18n/server";
import { SkillForm } from "../SkillForm";

export default async function NewSkillPage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">{t("New skill")}</h1>
      <SkillForm />
    </div>
  );
}
