import { PlusIcon } from "@/icons";
import { listAllScheduleActivities } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ScheduleTable } from "./ScheduleTable";

type PageProps = {
  searchParams: Promise<{ category?: string }>;
};

export default async function AdminSchedulePage({ searchParams }: PageProps) {
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const { category } = await searchParams;
  const allItems = await listAllScheduleActivities(token);
  const items = category ? allItems.filter((item) => item.category === category) : allItems;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {category && (
            <Link href="/admin-ifa/schedule" className="text-sm text-brand-500 hover:text-brand-600">
              ← Semua kategori
            </Link>
          )}
          <h1 className="mt-1 text-title-sm font-bold text-gray-800 dark:text-white/90">
            {category ? `Jadwal ${category}` : "Jadwal kegiatan rutin"}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {category
              ? `Kelola jadwal rutin untuk kategori ${category}.`
              : "Kelola jadwal perkuliahan, praktikum, rapat, dan kegiatan mingguan."}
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
