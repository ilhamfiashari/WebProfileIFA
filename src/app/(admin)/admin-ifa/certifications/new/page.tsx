import { getT } from "@/i18n/server";
import { CertificationForm } from "../CertificationForm";

export default async function NewCertificationPage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        {t("New certification")}
      </h1>
      <CertificationForm />
    </div>
  );
}
