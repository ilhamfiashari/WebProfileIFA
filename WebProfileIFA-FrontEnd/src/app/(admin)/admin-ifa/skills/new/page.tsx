import { getT } from "@/i18n/server";
import { Sparkles } from "lucide-react";
import { AdminFormHeader } from "../../_shared/AdminFormHeader";
import { SkillForm } from "../SkillForm";

export default async function NewSkillPage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <AdminFormHeader
        icon={Sparkles}
        title={t("Minat baru")}
        description={t("Tambahkan minat baru untuk ditampilkan di profil atau halaman website.")}
      />
      <SkillForm />
    </div>
  );
}
