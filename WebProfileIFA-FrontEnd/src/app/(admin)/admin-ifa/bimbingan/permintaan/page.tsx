import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { listThesisStudentRequests } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RequestReviewList } from "./RequestReviewList";

export default async function AdminBimbinganPermintaanPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const requests = await listThesisStudentRequests(token);
  return (
    <div className="mx-auto flex w-full max-w-[1600px] min-w-0 flex-col gap-5">
      <AdminPageHeader
        title={<>{t("Permintaan Pendaftaran")}</>}
        description={
          <>
            {t("Daftar permintaan pendaftaran bimbingan dari mahasiswa yang menunggu persetujuan.")}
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

      <RequestReviewList items={requests} />
    </div>
  );
}
