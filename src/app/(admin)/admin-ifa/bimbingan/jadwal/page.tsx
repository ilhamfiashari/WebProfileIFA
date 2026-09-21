import { getT } from "@/i18n/server";
import { listAllThesisBookings } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { CalendarClock } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BimbinganScheduleTable } from "./BimbinganScheduleTable";

export default async function AdminBimbinganJadwalPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const bookings = await listAllThesisBookings(token);
  const today = new Date();
  const todayKey = today.toISOString().slice(0, 10);
  const tomorrowKey = new Date(today.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const upcomingCount = bookings.filter((item) => item.date >= todayKey).length;
  const doneCount = bookings.filter((item) => item.progressSubmitted).length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin-ifa/bimbingan" className="text-sm text-brand-500 hover:text-brand-600">
          {t("← Kembali ke Bimbingan")}
        </Link>
        <h1 className="mt-1 flex items-center gap-2 text-title-sm font-bold text-gray-800 dark:text-white/90">
          <CalendarClock className="h-5 w-5 text-brand-500" strokeWidth={2} />
          {t("Semua Jadwal Bimbingan")}
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t(
            "{total} sesi bimbingan tercatat · {upcoming} akan datang · {done} sudah mengisi riwayat.",
            { total: bookings.length, upcoming: upcomingCount, done: doneCount },
          )}
        </p>
      </div>

      <BimbinganScheduleTable bookings={bookings} todayKey={todayKey} tomorrowKey={tomorrowKey} />
    </div>
  );
}
