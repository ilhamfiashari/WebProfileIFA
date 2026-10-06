import { getT } from "@/i18n/server";
import { listPlagiarismChecks } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { FileText } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DokumenBapFileManager } from "./DokumenBapFileManager";

export default async function AdminDokumenBapPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const checks = await listPlagiarismChecks(token);

  return (
    <div className="mx-auto flex w-full max-w-[1600px] min-w-0 flex-col gap-6">
      <header>
        <Link
          href="/admin-ifa/bimbingan"
          className="inline-flex items-center text-sm font-medium text-brand-500 transition hover:text-brand-600"
        >
          {t("← Kembali ke Bimbingan")}
        </Link>
        <h1 className="mt-3 flex items-center gap-2.5 text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
          <FileText className="h-7 w-7 shrink-0 text-brand-500" strokeWidth={2} />
          {t("Dokumen BAP")}
        </h1>
        <p className="mt-1.5 text-sm text-gray-500 dark:text-gray-400">
          {t(
            "Daftar dokumen BAP Sidang Akhir yang dilampirkan mahasiswa saat mengajukan cek plagiarisme.",
          )}
        </p>
      </header>
      <DokumenBapFileManager items={checks} />
    </div>
  );
}
