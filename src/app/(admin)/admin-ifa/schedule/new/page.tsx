import { getT } from "@/i18n/server";
import { ScheduleForm } from "../ScheduleForm";

export default async function NewScheduleActivityPage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        {t("Tambah kegiatan rutin")}
      </h1>
      <ScheduleForm />
    </div>
  );
}
