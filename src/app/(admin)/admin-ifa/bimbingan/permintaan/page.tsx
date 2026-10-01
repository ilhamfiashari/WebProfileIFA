import { getT } from "@/i18n/server";
import { listThesisStudentRequests } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { UserPlus } from "lucide-react";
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
      <header>
        <Link
          href="/admin-ifa/bimbingan"
          className="inline-flex items-center text-sm font-medium text-brand-500 transition hover:text-brand-600"
        >
          {t("← Kembali ke Bimbingan")}
        </Link>
        <h1 className="mt-3 flex items-center gap-2.5 text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
          <UserPlus
            className="h-7 w-7 shrink-0 text-brand-500"
            strokeWidth={2}
          />
          {t("Permintaan Pendaftaran")}
        </h1>
        <p className="mt-1.5 text-sm text-gray-500 dark:text-gray-400">
          {t(
            "Daftar permintaan pendaftaran bimbingan dari mahasiswa yang menunggu persetujuan.",
          )}
        </p>
      </header>

      <RequestReviewList items={requests} />
    </div>
  );
}
