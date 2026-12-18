import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { listPlagiarismChecks } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DokumenBapFileManager } from "./DokumenBapFileManager";
import { groupPlagiarismChecksByStudent } from "../plagiarisme/group-plagiarism";

export default async function AdminDokumenBapPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const checks = groupPlagiarismChecksByStudent(await listPlagiarismChecks(token)).map(
    (group) => group.latest,
  );

  return (
    <div className="mx-auto flex w-full max-w-[1600px] min-w-0 flex-col gap-6">
      <AdminPageHeader
        title={<>{t("Dokumen BAP")}</>}
        description={
          <>
            {t(
              "Daftar dokumen BAP Sidang Akhir yang dilampirkan mahasiswa saat mengajukan cek plagiarisme.",
            )}
          </>
        }
      />
      <header>
        <Link
          href="/admin-ifa/bimbingan"
          className="inline-flex items-center text-sm font-medium text-brand-500 transition hover:text-brand-600"
        >
          {t("← Kembali ke Bimbingan")}
        </Link>
      </header>
      <DokumenBapFileManager items={checks} />
    </div>
  );
}
