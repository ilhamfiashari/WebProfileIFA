import { getT } from "@/i18n/server";
import { ThesisStudentForm } from "../ThesisStudentForm";

export default async function NewThesisStudentPage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        {t("Tambah mahasiswa bimbingan")}
      </h1>
      <ThesisStudentForm />
    </div>
  );
}
