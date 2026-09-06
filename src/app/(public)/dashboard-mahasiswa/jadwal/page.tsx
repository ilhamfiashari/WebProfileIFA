import { AlertTriangle, CalendarClock, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { getCurrentUser } from "@/lib/userSession";
import { getMyBookings, getMyThesisProgress, getScheduleEvents } from "@/utils/api";
import { CancelBookingButton } from "../_components/CancelBookingButton";
import { SelfBookButton } from "./SelfBookButton";

type PageProps = {
  searchParams: Promise<{ month?: string; tab?: string }>;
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

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function formatMonthLabel(year: number, month: number) {
  return new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

const SELF_BOOK_WINDOW_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

function StatusPill({
  tone,
  children,
}: {
  tone: "success" | "danger" | "primary" | "muted";
  children: React.ReactNode;
}) {
  const styles = {
    success: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
    danger: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
    primary: "bg-primary/10 text-primary",
    muted: "bg-muted text-muted-foreground",
  } as const;
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${styles[tone]}`}>{children}</span>
  );
}

export default async function JadwalBimbinganPage({ searchParams }: PageProps) {
  const user = await getCurrentUser();
  if (!user) return null;

  const { month: monthParam, tab: tabParam } = await searchParams;
  const current = currentJakartaMonth();
  const selected = selectedMonth(monthParam, current);
  const tab = tabParam === "saya" ? "saya" : "tersedia";

  const [{ events }, bookings, progress] = await Promise.all([
    getScheduleEvents(selected.year, selected.month),
    getMyBookings(user.email),
    getMyThesisProgress(user.email),
  ]);
  const progressDates = new Set(progress.map((entry) => entry.date.slice(0, 10)));

  // Only show occurrences that have an actual quota configured — a
  // recurring activity without a quota isn't meant to be self-booked here.
  const bimbinganEvents = events
    .filter((event) => event.category === "Bimbingan" && event.quota != null)
    .sort((a, b) => a.start.localeCompare(b.start));

  const bookedDates = new Set(bookings.map((booking) => booking.date));
  const bookingIdByDate = new Map(bookings.map((booking) => [booking.date, booking.bookingId]));
  const bookingOrderByDate = new Map(bookings.map((booking) => [booking.date, booking.order]));
  const prev = shiftMonth(selected.year, selected.month, -1);
  const next = shiftMonth(selected.year, selected.month, 1);
  const tabHref = (value: string) => `?tab=${value}&month=${monthKey(selected.year, selected.month)}`;

  const todayKey = new Date().toISOString().slice(0, 10);
  const activeBookings = bookings.filter((booking) => !booking.noShowAt);
  const noShowBookings = bookings
    .filter((booking) => booking.noShowAt)
    .sort((a, b) => b.date.localeCompare(a.date));
  const upcomingBookings = activeBookings.filter((booking) => booking.date >= todayKey);
  const pastBookings = activeBookings
    .filter((booking) => booking.date < todayKey)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl text-foreground">Jadwal Bimbingan</h1>
        <p className="text-sm text-muted-foreground">
          Pilih jadwal yang tersedia dengan dosen dan waktu yang disediakan.
        </p>
      </div>

      <div className="flex gap-3 rounded-xl border border-amber-300/50 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <ul className="list-disc space-y-1 pl-4">
          <li>
            Jika sudah memilih jadwal tapi belum mengisi Riwayat Bimbingan hingga{" "}
            <strong>1 jam sebelum jadwal dimulai</strong>, jadwal otomatis dibatalkan dan kamu
            tidak bisa mengisi riwayat lagi untuk tanggal itu.
          </li>
          <li>
            Maksimal <strong>2 kali pemilihan jadwal</strong> dalam 1 minggu yang sama.
          </li>
        </ul>
      </div>

      <div className="flex gap-2 border-b border-border">
        <Link
          href={tabHref("tersedia")}
          className={`px-3 py-2 text-sm font-medium ${
            tab === "tersedia"
              ? "border-b-2 border-primary text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Jadwal Tersedia
        </Link>
        <Link
          href={tabHref("saya")}
          className={`px-3 py-2 text-sm font-medium ${
            tab === "saya"
              ? "border-b-2 border-primary text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Jadwal Saya
        </Link>
      </div>

      {tab === "tersedia" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-center gap-4">
            <Link
              href={`?tab=tersedia&month=${monthKey(prev.year, prev.month)}`}
              className="rounded-lg border border-border p-1.5 text-foreground hover:bg-accent"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <p className="text-sm font-semibold text-foreground">
              {formatMonthLabel(selected.year, selected.month)}
            </p>
            <Link
              href={`?tab=tersedia&month=${monthKey(next.year, next.month)}`}
              className="rounded-lg border border-border p-1.5 text-foreground hover:bg-accent"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-background shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Kuota</th>
                  <th className="px-4 py-3">Urutan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {bimbinganEvents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                      Tidak ada jadwal bimbingan bulan ini.
                    </td>
                  </tr>
                ) : (
                  bimbinganEvents.map((event, index) => {
                    const dateKey = event.start.slice(0, 10);
                    const timeLabel = `${event.start.slice(11, 16)} - ${event.end.slice(11, 16)}`;
                    const bookedCount = event.bookedCount ?? 0;
                    const full = event.quota != null && bookedCount >= event.quota;
                    const alreadyBooked = bookedDates.has(dateKey);
                    const bookingId = bookingIdByDate.get(dateKey);
                    const bookingOrder = bookingOrderByDate.get(dateKey);
                    const isPast = dateKey < todayKey;
                    const daysAhead = Math.round(
                      (new Date(`${dateKey}T00:00:00Z`).getTime() -
                        new Date(`${todayKey}T00:00:00Z`).getTime()) /
                        DAY_MS,
                    );
                    const tooFarAhead = daysAhead > SELF_BOOK_WINDOW_DAYS;
                    return (
                      <tr
                        key={event.id}
                        className={`border-b border-border last:border-0 ${index % 2 === 1 ? "bg-muted/20" : ""}`}
                      >
                        <td className="px-4 py-3 font-medium text-foreground">{formatDate(dateKey)}</td>
                        <td className="px-4 py-3 text-muted-foreground">{timeLabel}</td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {bookedCount}/{event.quota}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {alreadyBooked && bookingOrder != null ? (
                            <span className="font-medium text-foreground">
                              Ke-{bookingOrder} dari {event.quota}
                            </span>
                          ) : full || isPast || tooFarAhead ? (
                            "-"
                          ) : (
                            <span className="italic">
                              Ke-{bookedCount + 1} dari {event.quota} kalau pilih sekarang
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {alreadyBooked ? (
                            <StatusPill tone="primary">Terdaftar</StatusPill>
                          ) : full ? (
                            <StatusPill tone="danger">Penuh</StatusPill>
                          ) : isPast ? (
                            <StatusPill tone="muted">Sudah lewat</StatusPill>
                          ) : tooFarAhead ? (
                            <StatusPill tone="muted">Belum dibuka</StatusPill>
                          ) : (
                            <StatusPill tone="success">Tersedia</StatusPill>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {alreadyBooked && bookingId ? (
                            progressDates.has(dateKey) ? (
                              <span className="text-xs text-muted-foreground">Progress tercatat</span>
                            ) : (
                              <CancelBookingButton bookingId={bookingId} />
                            )
                          ) : (
                            !full &&
                            !isPast &&
                            !tooFarAhead &&
                            event.activityId && <SelfBookButton activityId={event.activityId} date={dateKey} />
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Jadwal Mendatang</h2>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-border bg-background shadow-sm">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Lokasi</th>
                    <th className="px-4 py-3">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {upcomingBookings.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                        Belum ada jadwal terdaftar.
                      </td>
                    </tr>
                  ) : (
                    upcomingBookings.map((booking, index) => (
                      <tr
                        key={booking.bookingId}
                        className={`border-b border-border last:border-0 ${index % 2 === 1 ? "bg-muted/20" : ""}`}
                      >
                        <td className="px-4 py-3 font-medium text-foreground">{formatDate(booking.date)}</td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {booking.startTime} - {booking.endTime}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{booking.location || "-"}</td>
                        <td className="px-4 py-3">
                          {progressDates.has(booking.date) ? (
                            <span className="text-xs text-muted-foreground">Progress tercatat</span>
                          ) : (
                            <CancelBookingButton bookingId={booking.bookingId} />
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {noShowBookings.length > 0 && (
            <div>
              <h2 className="mb-2 text-sm font-semibold text-foreground">
                Dibatalkan Otomatis
              </h2>
              <p className="mb-2 text-xs text-muted-foreground">
                Riwayat bimbingan tidak diisi sebelum batas waktu (1 jam sebelum jadwal).
              </p>
              <div className="overflow-x-auto rounded-2xl border border-border bg-background shadow-sm">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3">Waktu</th>
                      <th className="px-4 py-3">Lokasi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {noShowBookings.map((booking, index) => (
                      <tr
                        key={booking.bookingId}
                        className={`border-b border-border text-muted-foreground last:border-0 ${index % 2 === 1 ? "bg-muted/20" : ""}`}
                      >
                        <td className="px-4 py-3">{formatDate(booking.date)}</td>
                        <td className="px-4 py-3">
                          {booking.startTime} - {booking.endTime}
                        </td>
                        <td className="px-4 py-3">{booking.location || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div>
            <h2 className="mb-2 text-sm font-semibold text-foreground">Riwayat Jadwal</h2>
            <div className="overflow-x-auto rounded-2xl border border-border bg-background shadow-sm">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Lokasi</th>
                  </tr>
                </thead>
                <tbody>
                  {pastBookings.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">
                        Belum ada riwayat jadwal.
                      </td>
                    </tr>
                  ) : (
                    pastBookings.map((booking, index) => (
                      <tr
                        key={booking.bookingId}
                        className={`border-b border-border text-muted-foreground last:border-0 ${index % 2 === 1 ? "bg-muted/20" : ""}`}
                      >
                        <td className="px-4 py-3">{formatDate(booking.date)}</td>
                        <td className="px-4 py-3">
                          {booking.startTime} - {booking.endTime}
                        </td>
                        <td className="px-4 py-3">{booking.location || "-"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
