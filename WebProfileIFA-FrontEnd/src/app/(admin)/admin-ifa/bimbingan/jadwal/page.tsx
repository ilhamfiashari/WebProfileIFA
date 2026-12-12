import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { listAllThesisBookings } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BimbinganScheduleTable } from "./BimbinganScheduleTable";

export default async function AdminBimbinganJadwalPage() {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const bookings = await listAllThesisBookings(token);
  const dayInJakarta = (value: Date) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Asia/Jakarta",
    }).formatToParts(value);
    const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")}`;
  };
  const todayKey = dayInJakarta(new Date());
  const tomorrow = new Date(`${todayKey}T00:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const tomorrowKey = tomorrow.toISOString().slice(0, 10);
  const upcomingCount = bookings.filter((item) => item.date >= todayKey).length;
  const doneCount = bookings.filter((item) => item.progressSubmitted).length;

  return (
    <div className="mx-auto flex w-full max-w-[1600px] min-w-0 flex-col gap-5">
      <AdminPageHeader
        title={<>{t("Semua Jadwal Bimbingan")}</>}
        description={
          <>
            {t(
              "{total} sesi bimbingan tercatat · {upcoming} akan datang · {done} sudah mengisi riwayat.",
              { total: bookings.length, upcoming: upcomingCount, done: doneCount },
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

      <BimbinganScheduleTable bookings={bookings} todayKey={todayKey} tomorrowKey={tomorrowKey} />
    </div>
  );
}
