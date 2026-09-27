import { getT } from "@/i18n/server";
import { GraduationCap } from "lucide-react";
import { AdminFormHeader } from "../../_shared/AdminFormHeader";
import { EducationForm } from "../EducationForm";

export default async function NewEducationPage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <AdminFormHeader
        icon={GraduationCap}
        title={t("Riwayat pendidikan baru")}
        description={t("Tambahkan riwayat pendidikan untuk ditampilkan pada profil atau website.")}
      />
      <EducationForm />
    </div>
  );
}
