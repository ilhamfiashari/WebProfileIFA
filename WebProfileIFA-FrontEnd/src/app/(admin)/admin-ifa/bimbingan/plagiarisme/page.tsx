import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { listPlagiarismChecks } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PlagiarismCheckReviewList } from "./PlagiarismCheckReviewList";
import { groupPlagiarismChecksByStudent } from "./group-plagiarism";

export default async function AdminBimbinganPlagiarismePage() {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const items = await listPlagiarismChecks(token);
  const grouped = groupPlagiarismChecksByStudent(items);
  const pendingCount = grouped.filter((group) => group.latest.status !== "Disetujui").length;

  return (
    <div className="mx-auto flex w-full max-w-[1600px] min-w-0 flex-col gap-5">
      <AdminPageHeader
        title={t("Cek Plagiarisme")}
        description={t("{count} pengajuan belum disetujui.", { count: pendingCount })}
      />
      <header>
        <Link
          href="/admin-ifa/bimbingan"
          className="inline-flex items-center text-sm font-medium text-brand-500 transition hover:text-brand-600"
        >
          {t("← Kembali ke Bimbingan")}
        </Link>
      </header>

      <PlagiarismCheckReviewList items={items} />
    </div>
  );
}
