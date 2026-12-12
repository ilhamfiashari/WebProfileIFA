import { getT } from "@/i18n/server";
import { Box } from "lucide-react";
import { AdminFormHeader } from "../../_shared/AdminFormHeader";
import { ContentForm } from "../../_shared/ContentForm";

export default async function NewProjectPage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <AdminFormHeader
        icon={Box}
        title={t("Proyek baru")}
        description={t("Tambahkan proyek baru untuk ditampilkan di situs publik.")}
      />
      <ContentForm kind="projects" />
    </div>
  );
}
