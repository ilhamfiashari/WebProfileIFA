import { ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { getAdminToken } from "@/lib/adminAuth";
import { listThesisLogbooksForAdmin } from "@/lib/adminApi";
import { LogbookReviewList } from "./LogbookReviewList";

export default async function AdminLogbookPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const logbooks = await listThesisLogbooksForAdmin(token);
  const pending = logbooks.filter((item) => item.status === "Menunggu").length;
  return <div className="flex flex-col gap-6"><div><Link href="/admin-ifa/bimbingan" className="text-sm text-brand-500 hover:text-brand-600">{t("← Kembali ke Bimbingan")}</Link><h1 className="mt-1 flex items-center gap-2 text-title-sm font-bold text-gray-800 dark:text-white/90"><ClipboardCheck className="h-5 w-5 text-brand-500" />{t("Rekap & Validasi Logbook")}</h1><p className="mt-1 text-sm text-gray-500">{t("{count} pengajuan menunggu validasi. PDF hanya tersedia setelah disetujui dan membawa QR code verifikasi.", { count: pending })}</p></div><LogbookReviewList items={logbooks} /></div>;
}
