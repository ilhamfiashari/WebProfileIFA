import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { listAllThesisActivity } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActivityFeedList } from "./ActivityFeedList";

export default async function AdminBimbinganAktivitasPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const items = await listAllThesisActivity(token);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title={<>{t("Aktivitas Terbaru")}</>}
        description={
          <>
            {t("{count} aktivitas tercatat dari seluruh mahasiswa bimbingan.", {
              count: items.length,
            })}
          </>
        }
      />
      <div>
        <Link href="/admin-ifa/bimbingan" className="text-sm text-brand-500 hover:text-brand-600">
          {t("← Kembali ke Bimbingan")}
        </Link>
      </div>

      <ActivityFeedList items={items} />
    </div>
  );
}
