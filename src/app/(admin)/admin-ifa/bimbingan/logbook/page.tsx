import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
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
  return (
    <div className="mx-auto flex w-full max-w-[1600px] min-w-0 flex-col gap-6">
      <AdminPageHeader
        title={<>{t("Rekap & Validasi Logbook")}</>}
        description={
          <>
            {t(
              "{count} pengajuan menunggu validasi. PDF hanya tersedia setelah disetujui dan membawa QR code verifikasi.",
              { count: pending },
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
      <LogbookReviewList items={logbooks} />
    </div>
  );
}
