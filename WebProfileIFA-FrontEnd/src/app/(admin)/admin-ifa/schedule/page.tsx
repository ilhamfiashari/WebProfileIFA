import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { PlusIcon } from "@/icons";
import { listAllScheduleActivities, listAllThesisStudents } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { getScheduleEvents } from "@/utils/api";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ScheduleTabs } from "./ScheduleTabs";

type PageProps = {
  searchParams: Promise<{ category?: string; month?: string }>;
};

function currentJakartaMonth() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month") };
}

function selectedMonth(value: string | undefined, fallback: { year: number; month: number }) {
  const match = value?.match(/^(\d{4})-(\d{2})$/);
  if (!match) return fallback;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12) return fallback;
  return { year, month };
}

function monthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export default async function AdminSchedulePage({ searchParams }: PageProps) {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const { category, month: monthParam } = await searchParams;
  const current = currentJakartaMonth();
  const selected = selectedMonth(monthParam, current);

  const [allItems, scheduleResult, thesisStudents] = await Promise.all([
    listAllScheduleActivities(token),
    getScheduleEvents(selected.year, selected.month),
    listAllThesisStudents(token),
  ]);
  const items = category ? allItems.filter((item) => item.category === category) : allItems;
  const previewEvents = category
    ? scheduleResult.events.filter((event) => event.category === category)
    : scheduleResult.events;

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title={<>{category ? t("Jadwal {category}", { category }) : t("Jadwal kegiatan rutin")}</>}
        description={
          <>
            {category
              ? t("Kelola jadwal rutin untuk kategori {category}.", { category })
              : t("Kelola jadwal perkuliahan, praktikum, rapat, dan kegiatan mingguan.")}
          </>
        }
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {category && (
            <Link
              href="/admin-ifa/schedule"
              className="text-sm text-brand-500 hover:text-brand-600"
            >
              {t("← Semua kategori")}
            </Link>
          )}
        </div>
        <Link
          href="/admin-ifa/schedule/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          {t("Tambah Kegiatan Rutin")}
        </Link>
      </div>

      <ScheduleTabs
        calendarKey={monthKey(selected.year, selected.month)}
        calendarProps={{
          year: selected.year,
          month: selected.month,
          events: previewEvents,
          currentMonthKey: monthKey(current.year, current.month),
          connected: false,
          isAdmin: true,
          thesisStudents,
          basePath: "/admin-ifa/schedule",
          extraQuery: category ? { category } : undefined,
        }}
        scheduleItems={items}
      />
    </div>
  );
}
