import { getT } from "@/i18n/server";
import { PlusIcon } from "@/icons";
import { listAllScheduleActivities, listAllThesisStudents } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { getScheduleEvents } from "@/utils/api";
import Link from "next/link";
import { redirect } from "next/navigation";
import MonthlyCalendar from "../../../(public)/_components/calendar/monthly-calendar";
import { ImportSeminarCard } from "./ImportSeminarCard";
import { ScheduleTable } from "./ScheduleTable";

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
          <h1 className="mt-1 text-title-sm font-bold text-gray-800 dark:text-white/90">
            {category ? t("Jadwal {category}", { category }) : t("Jadwal kegiatan rutin")}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {category
              ? t("Kelola jadwal rutin untuk kategori {category}.", { category })
              : t("Kelola jadwal perkuliahan, praktikum, rapat, dan kegiatan mingguan.")}
          </p>
        </div>
        <Link
          href="/admin-ifa/schedule/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
        >
          <PlusIcon className="size-4" />
          {t("Tambah Kegiatan Rutin")}
        </Link>
      </div>

      {/* Same interactive admin calendar used on the public /calendar page —
          click a date to add a one-off activity, cancel/override an
          occurrence, or manage that date's bimbingan bookings. The table
          below still covers full CRUD on recurring activities themselves. */}
      <MonthlyCalendar
        key={monthKey(selected.year, selected.month)}
        year={selected.year}
        month={selected.month}
        events={previewEvents}
        currentMonthKey={monthKey(current.year, current.month)}
        connected={false}
        isAdmin
        thesisStudents={thesisStudents}
      />

      <ImportSeminarCard />

      <ScheduleTable items={items} />
    </div>
  );
}
