import { getT } from "@/i18n/server";
import { Briefcase } from "lucide-react";
import { AdminFormHeader } from "../../_shared/AdminFormHeader";
import { ExperienceForm } from "../ExperienceForm";

export default async function NewExperiencePage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <AdminFormHeader
        icon={Briefcase}
        title={t("Pengalaman baru")}
        description={t(
          "Tambahkan pengalaman kerja, organisasi, atau kegiatan profesional untuk profil atau website.",
        )}
      />
      <ExperienceForm />
    </div>
  );
}
