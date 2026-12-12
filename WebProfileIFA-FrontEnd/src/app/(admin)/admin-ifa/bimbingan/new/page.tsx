import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { ThesisStudentForm } from "../ThesisStudentForm";

export default async function NewThesisStudentPage() {
  const { t } = await getT();
  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Tambah mahasiswa bimbingan")}</>} />
      <ThesisStudentForm />
    </div>
  );
}
