import { BookOpen, CalendarClock, CheckCircle2, ClipboardList, TrendingUp } from "lucide-react";
import Link from "next/link";
import { getPublicCalendarEvents } from "@/lib/google-calendar";
import { getCurrentUser } from "@/lib/userSession";
import { getMyBookings, getMyThesisProfile, getMyThesisProgress, getScheduleEvents } from "@/utils/api";
import MonthlyCalendar from "../_components/calendar/monthly-calendar";
import { CancelBookingButton } from "./_components/CancelBookingButton";

type PageProps = {
  searchParams: Promise<{ month?: string }>;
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

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function StatCard({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-border bg-background p-5 shadow-sm">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${accent}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-xl font-semibold text-foreground">{value}</p>
      </div>
    </div>
  );
}

export default async function DashboardMahasiswaPage({ searchParams }: PageProps) {
  const user = await getCurrentUser();
  if (!user) return null;

  const current = currentJakartaMonth();
  const { month: monthParam } = await searchParams;
  const selected = selectedMonth(monthParam, current);

  const [{ profile }, progress, bookings, calendar, scheduleResult] = await Promise.all([
    getMyThesisProfile(user.email),
    getMyThesisProgress(user.email),
    getMyBookings(user.email),
    getPublicCalendarEvents(selected.year, selected.month),
    getScheduleEvents(selected.year, selected.month),
  ]);
  if (!profile) return null;

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = bookings.filter((booking) => booking.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const nextBooking = upcoming[0];
  const recentProgress = progress.slice(0, 3);
  const progressDates = new Set(progress.map((entry) => entry.date.slice(0, 10)));
  const nextBookingHasProgress = nextBooking ? progressDates.has(nextBooking.date) : false;

  const scheduleEvents = scheduleResult.events;
  const calendarEvents =
    calendar.status === "ready"
      ? [...calendar.events, ...scheduleEvents].sort((a, b) => a.start.localeCompare(b.start))
      : scheduleEvents;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl text-foreground">
          Halo, {profile.name || profile.nim} 👋
        </h1>
        <p className="text-sm text-muted-foreground">Semangat menyelesaikan Tugas Akhir!</p>
      </div>

      <Link
        href="/dashboard-mahasiswa/panduan"
        className="flex items-center gap-3 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-4 text-sm text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10"
      >
        <BookOpen className="h-5 w-5 shrink-0 text-primary" />
        <span>
          Belum paham alur bimbingan semester ini?{" "}
          <span className="font-semibold text-primary">Baca Panduan Mekanisme Bimbingan →</span>
        </span>
      </Link>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={ClipboardList}
          label="Bimbingan Tercatat"
          value={`${progress.length} kali`}
          accent="bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
        />
        <StatCard
          icon={TrendingUp}
          label="Progress TA"
          value={`${profile.percent}%`}
          accent="bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
        />
        <StatCard
          icon={CheckCircle2}
          label="Tahap Saat Ini"
          value={profile.stageLabel}
          accent="bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-primary" />
            <h2 className="font-heading text-lg text-foreground">Jadwal Bimbingan Berikutnya</h2>
          </div>
          {nextBooking ? (
            <div className="mt-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-foreground">{formatDate(nextBooking.date)}</p>
                <p className="text-sm text-muted-foreground">
                  {nextBooking.startTime} - {nextBooking.endTime}
                </p>
                {nextBooking.location && (
                  <p className="text-xs text-muted-foreground">{nextBooking.location}</p>
                )}
              </div>
              {nextBookingHasProgress ? (
                <span className="shrink-0 text-xs text-muted-foreground">Progress tercatat</span>
              ) : (
                <CancelBookingButton bookingId={nextBooking.bookingId} />
              )}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Belum ada jadwal terdaftar.{" "}
              <Link href="/dashboard-mahasiswa/jadwal" className="font-semibold text-primary hover:underline">
                Daftar jadwal →
              </Link>
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-primary" />
            <h2 className="font-heading text-lg text-foreground">Catatan Terbaru</h2>
          </div>
          {recentProgress.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Belum ada progress tercatat.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {recentProgress.map((entry) => (
                <li key={entry.id} className="border-b border-border pb-2 text-sm last:border-0 last:pb-0">
                  <p className="font-semibold text-foreground">{formatDate(entry.date)}</p>
                  {entry.notes && <p className="text-muted-foreground">{entry.notes}</p>}
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/dashboard-mahasiswa/riwayat"
            className="mt-3 inline-block text-xs font-semibold text-primary hover:underline"
          >
            Lihat semua riwayat →
          </Link>
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-primary" />
          <h2 className="font-heading text-lg text-foreground">Kalender Dosen Pembimbing</h2>
        </div>
        <MonthlyCalendar
          key={`${selected.year}-${selected.month}`}
          year={selected.year}
          month={selected.month}
          events={calendarEvents}
          currentMonthKey={monthKey(current.year, current.month)}
          connected={calendar.status === "ready"}
          isAdmin={false}
          currentUserEmail={user.email}
          isThesisStudent
          myBookings={bookings}
          myProgressDates={progress.map((entry) => entry.date.slice(0, 10))}
          hideDashboardLink
        />
      </div>
    </div>
  );
}
