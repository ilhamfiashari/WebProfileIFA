import { PlusIcon } from "@/icons";
import { listAllScheduleActivities } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ScheduleTable } from "./ScheduleTable";

export default async function AdminSchedulePage() {
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const items = await listAllScheduleActivities(token);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
            Jadwal kegiatan rutin
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Kelola jadwal perkuliahan, praktikum, rapat, dan kegiatan mingguan.
          </p>
        </div>
        <Link
          href="/admin-ifa/schedule/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          Tambah kegiatan
        </Link>
      </div>
      <ScheduleTable items={items} />
    </div>
  );
}
