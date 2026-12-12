import { getT } from "@/i18n/server";
import { Award } from "lucide-react";
import { AdminFormHeader } from "../../_shared/AdminFormHeader";
import { CertificationForm } from "../CertificationForm";

export default async function NewCertificationPage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <AdminFormHeader
        icon={Award}
        title={t("Sertifikasi baru")}
        description={t("Tambahkan data sertifikasi untuk ditampilkan pada profil atau website.")}
      />
      <CertificationForm />
    </div>
  );
}
