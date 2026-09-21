import { type Locale, intlTag } from "@/i18n/config";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import { getScheduleActivityAny, listActivityBookings } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

const DAYS = [
  "",
  msg("Senin"),
  msg("Selasa"),
  msg("Rabu"),
  msg("Kamis"),
  msg("Jumat"),
  msg("Sabtu"),
  msg("Minggu"),
];

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export default async function ScheduleActivityBookingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { t, locale } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const [activity, bookings] = await Promise.all([
    getScheduleActivityAny(token, id),
    listActivityBookings(token, id),
  ]);
  if (!activity) notFound();

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = bookings.filter((booking) => booking.date >= today);
  const past = bookings
    .filter((booking) => booking.date < today)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin-ifa/schedule" className="text-sm text-brand-500 hover:text-brand-600">
          {t("← Kembali ke jadwal")}
        </Link>
        <h1 className="mt-1 text-title-sm font-bold text-gray-800 dark:text-white/90">
          {t("Mahasiswa Terdaftar · {title}", { title: activity.title })}
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t(DAYS[activity.dayOfWeek])}, {activity.startTime}–{activity.endTime}
          {activity.quota != null ? t(" · Kuota {quota}", { quota: activity.quota }) : ""}
        </p>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
        <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
          {t("Jadwal Mendatang")}
        </h2>
        {upcoming.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">
            {t("Belum ada mahasiswa terdaftar untuk jadwal mendatang.")}
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-400 dark:border-gray-800">
                  <th className="py-2 pr-4 font-medium">{t("Tanggal")}</th>
                  <th className="py-2 pr-4 font-medium">{t("Mahasiswa")}</th>
                  <th className="py-2 font-medium">{t("NIM")}</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.map((booking, index) => (
                  <tr
                    key={booking.id}
                    className={`border-b border-gray-100 last:border-0 dark:border-gray-800 ${
                      index % 2 === 1 ? "bg-gray-50 dark:bg-white/3" : ""
                    }`}
                  >
                    <td className="whitespace-nowrap py-2.5 pr-4 text-gray-500">
                      {formatDate(locale, booking.date)}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-gray-800 dark:text-white/90">
                      {booking.thesisStudent.name || booking.thesisStudent.nim}
                    </td>
                    <td className="py-2.5 text-gray-500">{booking.thesisStudent.nim}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
        <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">{t("Riwayat")}</h2>
        {past.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">{t("Belum ada riwayat.")}</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left text-xs uppercase tracking-wide text-gray-400 dark:border-gray-800">
                  <th className="py-2 pr-4 font-medium">{t("Tanggal")}</th>
                  <th className="py-2 pr-4 font-medium">{t("Mahasiswa")}</th>
                  <th className="py-2 font-medium">{t("NIM")}</th>
                </tr>
              </thead>
              <tbody>
                {past.map((booking, index) => (
                  <tr
                    key={booking.id}
                    className={`border-b border-gray-100 text-gray-500 last:border-0 dark:border-gray-800 ${
                      index % 2 === 1 ? "bg-gray-50 dark:bg-white/3" : ""
                    }`}
                  >
                    <td className="whitespace-nowrap py-2.5 pr-4">
                      {formatDate(locale, booking.date)}
                    </td>
                    <td className="py-2.5 pr-4">
                      {booking.thesisStudent.name || booking.thesisStudent.nim}
                    </td>
                    <td className="py-2.5">{booking.thesisStudent.nim}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
