import { getT } from "@/i18n/server";
import { Calendar } from "lucide-react";
import { AdminFormHeader } from "../../_shared/AdminFormHeader";
import { ScheduleForm } from "../ScheduleForm";

export default async function NewScheduleActivityPage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <AdminFormHeader
        icon={Calendar}
        title={t("Tambah kegiatan rutin")}
        description={t(
          "Buat kegiatan rutin untuk penjadwalan perkuliahan, praktikum, atau aktivitas akademik lainnya.",
        )}
      />
      <ScheduleForm />
    </div>
  );
}
