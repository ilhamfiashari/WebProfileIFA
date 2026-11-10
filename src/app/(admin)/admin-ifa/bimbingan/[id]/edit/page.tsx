import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { getThesisStudentAny } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ThesisStudentForm } from "../../ThesisStudentForm";

export default async function EditThesisStudentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { t } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const item = await getThesisStudentAny(token, id);
  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Edit mahasiswa bimbingan")}</>} />
      <div className="flex items-center justify-end">
        <Link
          href={`/admin-ifa/bimbingan/${item.id}/riwayat`}
          className="text-sm font-semibold text-brand-500 hover:underline"
        >
          {t("Lihat riwayat & dokumen →")}
        </Link>
      </div>
      <ThesisStudentForm
        id={item.id}
        initial={{
          nim: item.nim,
          name: item.name || "",
          email: item.email || "",
          thesisTitle: item.thesisTitle || "",
          scheme: (item.scheme || "Reguler") as "Reguler" | "Capstone" | "Teknologi Tepat Guna",
          status: item.status as "Berjalan" | "Selesai" | "Berhenti",
          notes: item.notes || "",
          proposalSeminarDone: item.proposalSeminarDone,
          proposalSeminarDate: item.proposalSeminarDate
            ? item.proposalSeminarDate.slice(0, 10)
            : "",
          finalExamDone: item.finalExamDone,
          finalExamDate: item.finalExamDate ? item.finalExamDate.slice(0, 10) : "",
        }}
      />
    </div>
  );
}
