import { getT } from "@/i18n/server";
import { listPerwalianRequests } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { MessageSquare } from "lucide-react";
import { redirect } from "next/navigation";
import { PerwalianRequestList } from "./PerwalianRequestList";

export default async function AdminPerwalianPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const requests = await listPerwalianRequests(token);
  const pending = requests.filter((request) => request.status === "Pending").length;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="flex items-center gap-2 text-title-sm font-bold text-gray-800 dark:text-white/90">
          <MessageSquare className="h-5 w-5 text-brand-500" /> {t("Perwalian Mahasiswa")}
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t("{count} pengajuan mahasiswa wali menunggu persetujuan.", { count: pending })}
        </p>
      </div>
      <PerwalianRequestList items={requests} />
    </div>
  );
}
