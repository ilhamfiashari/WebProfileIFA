import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { getAdminToken } from "@/lib/adminAuth";
import { listThesisApprovalLettersForAdmin } from "@/lib/adminApi";
import { ApprovalLetterReviewList } from "./ApprovalLetterReviewList";

export default async function AdminApprovalLetterPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const letters = await listThesisApprovalLettersForAdmin(token);
  const pending = letters.filter((item) => item.status === "Menunggu").length;
  return (
    <div className="mx-auto flex w-full max-w-[1600px] min-w-0 flex-col gap-6">
      <AdminPageHeader
        title={<>{t("Validasi Surat Persetujuan")}</>}
        description={
          <>
            {t(
              "{count} pengajuan menunggu validasi. PDF hanya tersedia setelah disetujui dan membawa QR code tanda tangan digital pembimbing.",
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
      <ApprovalLetterReviewList items={letters} />
    </div>
  );
}
