import { StudentPageHeader } from "@/app/(public)/dashboard-mahasiswa/_components/StudentPageHeader";
import { type Locale, intlTag } from "@/i18n/config";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import { type SeatMode, resolveFillDeadlineHours } from "@/lib/bimbingan-mode";
import { getCurrentUser } from "@/lib/userSession";
import {
  type MyBooking,
  getMyBookings,
  getMyThesisProfile,
  getMyThesisProgress,
  getScheduleEvents,
} from "@/utils/api";
import type { DriveStep } from "driver.js";
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  History,
  Info,
  ListChecks,
  MapPin,
  Users,
  Video,
} from "lucide-react";
import Link from "next/link";
import { CancelBookingButton } from "../_components/CancelBookingButton";
import { PageTour } from "../_components/PageTour";
import { LocationFilter } from "./LocationFilter";
import { SelfBookButton } from "./SelfBookButton";
import { SwitchSeatModeButton } from "./SwitchSeatModeButton";

type PageProps = {
  searchParams: Promise<{ month?: string; tab?: string; lokasi?: string }>;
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

function formatMonthLabel(locale: Locale, year: number, month: number) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

/** A moment in time (not a calendar date), shown as the day it falls on in WIB. */
function formatInstantWib(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatDeadlineTargetWib(locale: Locale, ms: number) {
  const date = new Date(ms);
  const tag = intlTag(locale);
  return {
    dateLabel: new Intl.DateTimeFormat(tag, {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(date),
    timeLabel: `${new Intl.DateTimeFormat(tag, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    }).format(date)} WIB`,
  };
}

function formatDateTile(locale: Locale, value: string) {
  const date = new Date(value);
  return {
    weekday: new Intl.DateTimeFormat(intlTag(locale), { weekday: "long", timeZone: "UTC" }).format(
      date,
    ),
    day: new Intl.DateTimeFormat(intlTag(locale), { day: "numeric", timeZone: "UTC" }).format(date),
    monthYear: new Intl.DateTimeFormat(intlTag(locale), {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(date),
  };
}

const SELF_BOOK_WINDOW_DAYS = 7;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const STATUS_TONES = {
  success: {
    label: msg("Tersedia"),
    description: msg("Slot masih tersedia."),
    dot: "bg-emerald-500",
    pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
  },
  warning: {
    label: msg("Hampir Penuh"),
    description: msg("Kuota tinggal sedikit."),
    dot: "bg-amber-500",
    pill: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  },
  danger: {
    label: msg("Penuh"),
    description: msg("Kuota sudah penuh."),
    dot: "bg-red-500",
    pill: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
  },
  primary: {
    label: msg("Terdaftar"),
    description: msg("Kamu sudah memilih slot ini."),
    // Explicit blue, not the theme's --primary token — on the default theme
    // --primary is a near-black navy (11% lightness), which read as the
    // same gray as the "muted" tone below and made the two indistinguishable.
    dot: "bg-blue-500",
    pill: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
  },
  muted: {
    label: msg("Tidak Bisa Dipilih"),
    description: msg("Sudah lewat atau belum dibuka untuk pendaftaran."),
    dot: "bg-gray-400",
    pill: "bg-muted text-muted-foreground",
  },
} as const;

type Tone = keyof typeof STATUS_TONES;

function StatusPill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_TONES[tone].pill}`}
    >
      {children}
    </span>
  );
}

const BIMBINGAN_MODE_STYLES: Record<string, { label: string; pill: string }> = {
  async: {
    label: msg("Asynchronous"),
    pill: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-400",
  },
  sync_luring: {
    label: msg("Sync Luring"),
    pill: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-400",
  },
  sync_daring: {
    label: msg("Sync Daring"),
    pill: "bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-400",
  },
  // Cyan, matching the monthly calendar's Hybrid colour (teal is Sync Daring).
  hybrid: {
    label: msg("Hybrid"),
    pill: "bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300",
  },
};

const SEAT_MODE_LABELS: Record<SeatMode, string> = {
  sync_luring: msg("Sync Luring"),
  async: msg("Async"),
};

/** A student's own seat on a hybrid session, tinted like the Hybrid badge. */
function SeatModeBadge({ seatMode, t }: { seatMode: SeatMode; t: (s: string) => string }) {
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${BIMBINGAN_MODE_STYLES.hybrid.pill}`}
      title={t("Hybrid")}
    >
      {t(SEAT_MODE_LABELS[seatMode])}
    </span>
  );
}

/**
 * The seat-mode switch, shown only while it can work: the activity is (still)
 * hybrid, the booking is active and the session hasn't started. Dosen-added
 * bookings qualify too (the backend keeps `switchableUntil` for them).
 */
function SeatModeSwitch({ booking, now }: { booking: MyBooking; now: number }) {
  const { seatMode, switchableUntil } = booking;
  if (booking.bimbinganMode !== "hybrid" || !seatMode || !switchableUntil) return null;
  if (booking.noShowAt || booking.cancelledAt) return null;
  if (new Date(switchableUntil).getTime() <= now) return null;
  return (
    <SwitchSeatModeButton
      bookingId={booking.bookingId}
      seatMode={seatMode}
      switchableUntil={switchableUntil}
    />
  );
}

/** One booking per activity per date, so the pair identifies the slot. */
function slotKey(activityId: string, date: string) {
  return `${activityId}|${date}`;
}

function BimbinganModeBadge({
  mode,
  t,
}: { mode: string | null | undefined; t: (s: string) => string }) {
  if (!mode || !BIMBINGAN_MODE_STYLES[mode]) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  const style = BIMBINGAN_MODE_STYLES[mode];
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${style.pill}`}
    >
      {t(style.label)}
    </span>
  );
}

function LocationIcon({ location }: { location: string | null | undefined }) {
  const lower = (location || "").toLowerCase();
  const isOnline = lower.includes("online") || lower.includes("meet") || lower.includes("zoom");
  const Icon = isOnline ? Video : MapPin;
  return <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />;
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

export default async function JadwalBimbinganPage({ searchParams }: PageProps) {
  const { t, locale } = await getT();
  const user = await getCurrentUser();
  if (!user) return null;

  const { month: monthParam, tab: tabParam, lokasi: lokasiParam } = await searchParams;
  const current = currentJakartaMonth();
  const selected = selectedMonth(monthParam, current);
  const tab = tabParam === "saya" ? "saya" : "tersedia";

  const [{ events }, bookings, progress, { profile }] = await Promise.all([
    getScheduleEvents(selected.year, selected.month),
    getMyBookings(user.email),
    getMyThesisProgress(user.email),
    getMyThesisProfile(user.email),
  ]);
  const scheme = profile?.scheme ?? null;
  const block = profile?.bimbinganBlock ?? null;
  const progressDates = new Set(progress.map((entry) => entry.date.slice(0, 10)));

  // Only show occurrences that have an actual quota configured — a
  // recurring activity without a quota isn't meant to be self-booked here.
  // A hybrid slot needs both its Sync Luring and its Async quota set.
  const bimbinganEvents = events
    .filter(
      (event) =>
        event.category === "Bimbingan" &&
        event.quota != null &&
        (event.bimbinganMode !== "hybrid" || event.asyncQuota != null),
    )
    .sort((a, b) => a.start.localeCompare(b.start));

  const distinctLocations = Array.from(
    new Set(
      bimbinganEvents.map((event) => event.location).filter((value): value is string => !!value),
    ),
  ).sort((a, b) => a.localeCompare(b));

  const filteredEvents = lokasiParam
    ? bimbinganEvents.filter((event) => event.location === lokasiParam)
    : bimbinganEvents;

  // Keyed by activity + date: two different Bimbingan series can share a date.
  // Only live (non-cancelled, non-noShow) bookings count as currently "Terdaftar".
  const bookingBySlot = new Map(
    bookings
      .filter((booking) => !booking.noShowAt && !booking.cancelledAt)
      .map((booking) => [slotKey(booking.activityId, booking.date), booking]),
  );
  const voidedBookingBySlot = new Map(
    bookings
      .filter((booking) => Boolean(booking.noShowAt || booking.cancelledAt))
      .map((booking) => [slotKey(booking.activityId, booking.date), booking]),
  );
  const prev = shiftMonth(selected.year, selected.month, -1);
  const next = shiftMonth(selected.year, selected.month, 1);
  const lokasiSuffix = lokasiParam ? `&lokasi=${encodeURIComponent(lokasiParam)}` : "";
  const tabHref = (value: string) =>
    `?tab=${value}&month=${monthKey(selected.year, selected.month)}`;

  // One clock reading per request (React's purity rule forbids Date.now() in render).
  const now = new Date();
  const nowMs = now.getTime();
  const todayKey = now.toISOString().slice(0, 10);
  const activeBookings = bookings.filter((booking) => !booking.noShowAt);
  const noShowBookings = bookings
    .filter((booking) => booking.noShowAt)
    .sort((a, b) => b.date.localeCompare(a.date));
  const upcomingBookings = activeBookings.filter((booking) => booking.date >= todayKey);
  const pastBookings = activeBookings
    .filter((booking) => booking.date < todayKey)
    .sort((a, b) => b.date.localeCompare(a.date));

  const nextBooking = [...upcomingBookings].sort((a, b) => a.date.localeCompare(b.date))[0];
  const nextBookingTile = nextBooking ? formatDateTile(locale, nextBooking.date) : null;
  const nextBookingHasProgress = nextBooking ? progressDates.has(nextBooking.date) : false;
  // Real per-session notes the student wrote in Riwayat Bimbingan — there's no
  // separate "topic" field captured at booking time, so this is the honest
  // stand-in, shown only once it actually exists.
  const nextBookingProgress = nextBooking
    ? progress.find((entry) => entry.date.slice(0, 10) === nextBooking.date)
    : undefined;

  const bimbinganTerakhirValue = pastBookings[0]
    ? formatDate(locale, pastBookings[0].date)
    : t("Belum ada");

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=jadwal-tabs]",
      popover: {
        title: t("Dua tampilan jadwal"),
        description: t(
          '"Jadwal Tersedia" menampilkan slot yang bisa kamu booking, sementara "Jadwal Saya" menampilkan jadwal yang sudah kamu pilih.',
        ),
      },
    },
    {
      element: "[data-tour=jadwal-filter-lokasi]",
      popover: {
        title: t("Filter lokasi"),
        description: t("Persempit daftar jadwal ke ruangan atau media (daring/luring) tertentu."),
      },
    },
    {
      element: "[data-tour=jadwal-tabel-slot]",
      popover: {
        title: t("Daftar slot tersedia"),
        description: t(
          "Cek kuota dan status tiap slot di sini, lalu pilih lewat tombol di kolom Aksi untuk booking jadwal bimbingan.",
        ),
      },
    },
    {
      element: "[data-tour=jadwal-anda-card]",
      popover: {
        title: t("Jadwal Anda"),
        description: t(
          "Jadwal terdekat yang sudah kamu booking selalu tampil di sini, lengkap dengan opsi membatalkan.",
        ),
      },
    },
    {
      element: "[data-tour=jadwal-keterangan-status]",
      popover: {
        title: t("Arti warna status"),
        description: t(
          "Panduan warna ini membantu kamu membaca status tiap slot: Tersedia, Hampir Penuh, Penuh, Terdaftar, atau Tidak Bisa Dipilih.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <StudentPageHeader title={t("Jadwal Bimbingan")} scheme={scheme || "Reguler"} />
      <PageTour pageKey="jadwal-bimbingan" steps={tourSteps} />
      {scheme === "Capstone" && (
        <p className="mt-1 text-xs text-muted-foreground">
          {t(
            "Sebagai mahasiswa Capstone, kamu bisa mengundang rekan satu tim (sesama Capstone) saat mendaftar jadwal — mereka menerima email undangan untuk menyetujui bimbingan bersama.",
          )}
        </p>
      )}

      {block && (
        <div
          role="alert"
          className="flex gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 shadow-sm dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-100"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300">
            <Ban className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-semibold">
              {block.kind === "permanent"
                ? t("Pendaftaran jadwal bimbingan kamu diblokir")
                : t("Pendaftaran jadwal bimbingan kamu diblokir sementara")}
            </p>
            <p className="mt-1 leading-relaxed">
              {block.kind === "permanent"
                ? t(
                    "Dua jadwal berturut-turut dibatalkan otomatis karena Riwayat Bimbingan tidak diisi sebelum batas waktu sesi. Tombol pilih jadwal dikunci sampai dosen pembimbing membuka blokir. Hubungi dosen pembimbing.",
                  )
                : t(
                    "Jadwal sebelumnya dibatalkan otomatis karena Riwayat Bimbingan tidak diisi sebelum batas waktu sesi. Tombol pilih jadwal dikunci sampai {date}. Jadwal yang sudah kamu pilih tetap berlaku.",
                    { date: formatInstantWib(locale, block.until ?? block.since) },
                  )}
            </p>
            <p className="mt-1 text-xs opacity-80">
              {t("Dua pembatalan otomatis berturut-turut menjadikan blokir permanen.")}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={CheckCircle2}
          label={t("Jadwal Aktif")}
          value={t("{count} jadwal", { count: upcomingBookings.length })}
          accent="bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
        />
        <StatCard
          icon={History}
          label={t("Bimbingan Selesai")}
          value={t("{count} sesi", { count: pastBookings.length })}
          accent="bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
        />
        <StatCard
          icon={Clock}
          label={t("Bimbingan Terakhir")}
          value={bimbinganTerakhirValue}
          accent="bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex gap-3 rounded-xl border border-amber-300/50 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <ul className="list-disc space-y-1.5 pl-4">
              <li>
                {t("Batas waktu pengisian")}{" "}
                <strong>{t("Riwayat Bimbingan")}</strong>{" "}
                {t(
                  "bersifat fleksibel mengikuti pengaturan dosen pada masing-masing sesi (lihat keterangan batas waktu di tiap jadwal). Jika belum diisi hingga batas tersebut, jadwal otomatis dibatalkan dan kamu tidak bisa mengisi riwayat lagi untuk tanggal itu.",
                )}
              </li>
              <li>
                {t(
                  "Pendaftaran jadwal ditutup mengikuti batas waktu sesi yang berlaku — khusus sesi Async tetap terbuka hingga sesi selesai, dan pada sesi Hybrid mode bimbingan masih bisa disesuaikan sebelum sesi dimulai.",
                )}
              </li>
              <li>
                {t("Jadwal yang dibatalkan otomatis akan")}{" "}
                <strong>{t("memblokir pendaftaran jadwal baru selama 7 hari")}</strong>
                {t(
                  ". Jika terjadi 2 kali berturut-turut, pendaftaran diblokir sementara hingga dosen pembimbing membukanya kembali.",
                )}
              </li>
              <li>
                {t("Setiap mahasiswa dapat memilih maksimal")}{" "}
                <strong>{t("2 jadwal bimbingan")}</strong>{" "}
                {t("dalam 1 minggu yang sama.")}
              </li>
            </ul>
          </div>

          <div className="flex gap-2 border-b border-border" data-tour="jadwal-tabs">
            <Link
              href={tabHref("tersedia")}
              className={`px-3 py-2 text-sm font-medium ${
                tab === "tersedia"
                  ? "border-b-2 border-primary text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("Jadwal Tersedia")}
            </Link>
            <Link
              href={tabHref("saya")}
              className={`px-3 py-2 text-sm font-medium ${
                tab === "saya"
                  ? "border-b-2 border-primary text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("Jadwal Saya")}
            </Link>
          </div>

          {tab === "tersedia" ? (
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <Link
                    href={`?tab=tersedia&month=${monthKey(prev.year, prev.month)}${lokasiSuffix}`}
                    className="rounded-lg border border-border p-1.5 text-foreground hover:bg-accent"
                    aria-label={t("Bulan sebelumnya")}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Link>
                  <p className="text-sm font-semibold text-foreground">
                    {formatMonthLabel(locale, selected.year, selected.month)}
                  </p>
                  <Link
                    href={`?tab=tersedia&month=${monthKey(next.year, next.month)}${lokasiSuffix}`}
                    className="rounded-lg border border-border p-1.5 text-foreground hover:bg-accent"
                    aria-label={t("Bulan berikutnya")}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
                <div data-tour="jadwal-filter-lokasi">
                  <LocationFilter locations={distinctLocations} />
                </div>
              </div>

              <div
                className="overflow-x-auto rounded-2xl border border-border bg-background shadow-sm"
                data-tour="jadwal-tabel-slot"
              >
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3">{t("Tanggal")}</th>
                      <th className="px-4 py-3">{t("Waktu")}</th>
                      <th className="px-4 py-3">{t("Tenggat Riwayat")}</th>
                      <th className="px-4 py-3">{t("Lokasi/Media")}</th>
                      <th className="px-4 py-3">{t("Mode Bimbingan")}</th>
                      <th className="px-4 py-3">{t("Kuota")}</th>
                      <th className="px-4 py-3">{t("Status")}</th>
                      <th className="px-4 py-3">{t("Aksi")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEvents.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                          {t("Tidak ada jadwal bimbingan bulan ini.")}
                        </td>
                      </tr>
                    ) : (
                      filteredEvents.map((event, index) => {
                        const dateKey = event.start.slice(0, 10);
                        const timeLabel = `${event.start.slice(11, 16)} - ${event.end.slice(11, 16)}`;
                        const bookedCount = event.bookedCount ?? 0;
                        const isHybrid = event.bimbinganMode === "hybrid";
                        // Hybrid: listed only when both quotas are set (see filter above).
                        const luringQuota = event.quota ?? 0;
                        const asyncQuota = event.asyncQuota ?? 0;
                        const luringBooked = event.bookedCountLuring ?? 0;
                        const asyncBooked = event.bookedCountAsync ?? 0;
                        const luringFull = luringBooked >= luringQuota;
                        const asyncFull = asyncBooked >= asyncQuota;
                        const hybridRemaining =
                          Math.max(luringQuota - luringBooked, 0) +
                          Math.max(asyncQuota - asyncBooked, 0);
                        const full = isHybrid
                          ? luringFull && asyncFull
                          : event.quota != null && bookedCount >= event.quota;
                        const almostFull = isHybrid
                          ? hybridRemaining === 1
                          : !full &&
                            event.quota != null &&
                            event.quota >= 2 &&
                            bookedCount === event.quota - 1;
                        const myBooking = event.activityId
                          ? bookingBySlot.get(slotKey(event.activityId, dateKey))
                          : undefined;
                        const myVoidedBooking = event.activityId
                          ? voidedBookingBySlot.get(slotKey(event.activityId, dateKey))
                          : undefined;
                        const alreadyBooked = !!myBooking;
                        const wasCancelled = !alreadyBooked && !!myVoidedBooking;
                        const bookingId = myBooking?.bookingId;
                        const bookingOrder = myBooking?.order;
                        // The booking's own quota is per mode on hybrid sessions.
                        const bookingQuota = isHybrid ? myBooking?.quota : event.quota;
                        const mySeatMode = isHybrid ? myBooking?.seatMode : null;
                        const isPast = dateKey < todayKey;
                        const daysAhead = Math.round(
                          (new Date(`${dateKey}T00:00:00Z`).getTime() -
                            new Date(`${todayKey}T00:00:00Z`).getTime()) /
                            DAY_MS,
                        );
                        const tooFarAhead = daysAhead > SELF_BOOK_WINDOW_DAYS;
                        // Session times are WIB wall-clock; non-async booking closes `fillDeadlineHours` before start.
                        const startsAtMs = new Date(`${event.start.slice(0, 19)}+07:00`).getTime();
                        const endsAtMs = new Date(`${event.end.slice(0, 19)}+07:00`).getTime();
                        const deadlineHours = resolveFillDeadlineHours(event.fillDeadlineHours);
                        const deadlineAtMs = startsAtMs - deadlineHours * HOUR_MS;
                        const deadlineTarget = formatDeadlineTargetWib(locale, deadlineAtMs);
                        const hasFilledProgress = progressDates.has(dateKey);
                        const deadlinePassed = nowMs >= deadlineAtMs;
                        // An async session has no meeting time to prepare for, so it stays
                        // open until its window ends; every other mode closes `deadlineHours` ahead.
                        const tooSoon =
                          event.bimbinganMode === "async"
                            ? nowMs >= endsAtMs
                            : !isPast && startsAtMs - nowMs < deadlineHours * HOUR_MS;
                        const canPick =
                          !alreadyBooked && !wasCancelled && !full && !isPast && !tooFarAhead && !tooSoon;

                        return (
                          <tr
                            key={event.id}
                            className={`border-b border-border last:border-0 ${index % 2 === 1 ? "bg-muted/20" : ""}`}
                          >
                            <td className="whitespace-nowrap px-4 py-3 font-medium text-foreground">
                              {formatDate(locale, dateKey)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                              {timeLabel}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                              <div
                                className={
                                  alreadyBooked && !hasFilledProgress && !deadlinePassed
                                    ? "font-medium text-amber-700 dark:text-amber-300"
                                    : deadlinePassed
                                      ? "text-muted-foreground/75"
                                      : "text-foreground"
                                }
                              >
                                {deadlineTarget.dateLabel} · {deadlineTarget.timeLabel}
                              </div>
                              <div className="flex items-center gap-1.5 text-xs">
                                <span>{t("H-{hours} jam", { hours: deadlineHours })}</span>
                                {alreadyBooked && hasFilledProgress && (
                                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                    · {t("Riwayat terisi")}
                                  </span>
                                )}
                                {alreadyBooked && !hasFilledProgress && !deadlinePassed && (
                                  <span className="font-medium text-amber-700 dark:text-amber-300">
                                    · {t("Belum diisi")}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              <span className="flex items-center gap-1.5">
                                <LocationIcon location={event.location} />
                                {event.location || "-"}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <BimbinganModeBadge mode={event.bimbinganMode} t={t} />
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {isHybrid ? (
                                <>
                                  <div className="whitespace-nowrap">
                                    {t("Luring {booked}/{quota}", {
                                      booked: luringBooked,
                                      quota: luringQuota,
                                    })}
                                  </div>
                                  <div className="whitespace-nowrap">
                                    {t("Async {booked}/{quota}", {
                                      booked: asyncBooked,
                                      quota: asyncQuota,
                                    })}
                                  </div>
                                </>
                              ) : (
                                <div>
                                  {bookedCount}/{event.quota}
                                </div>
                              )}
                              {alreadyBooked && bookingOrder != null ? (
                                <div className="text-xs text-muted-foreground">
                                  {bookingOrder === 0
                                    ? "-"
                                    : t("Ke-{n} dari {quota}", {
                                        n: bookingOrder,
                                        quota: bookingQuota ?? "-",
                                      })}
                                  {mySeatMode ? ` · ${t(SEAT_MODE_LABELS[mySeatMode])}` : ""}
                                </div>
                              ) : canPick && !isHybrid ? (
                                <div className="text-xs italic text-muted-foreground">
                                  {t("Ke-{n} kalau pilih sekarang", { n: bookedCount + 1 })}
                                </div>
                              ) : null}
                            </td>
                            <td className="px-4 py-3">
                              {alreadyBooked ? (
                                <StatusPill tone="primary">{t("Terdaftar")}</StatusPill>
                              ) : wasCancelled ? (
                                <StatusPill tone="muted">
                                  {myVoidedBooking?.cancelledAt
                                    ? t("Dibatalkan dosen")
                                    : t("Dibatalkan Otomatis")}
                                </StatusPill>
                              ) : full ? (
                                <StatusPill tone="danger">{t("Penuh")}</StatusPill>
                              ) : isPast ? (
                                <StatusPill tone="muted">{t("Sudah lewat")}</StatusPill>
                              ) : tooFarAhead ? (
                                <StatusPill tone="muted">{t("Belum dibuka")}</StatusPill>
                              ) : tooSoon ? (
                                <StatusPill tone="muted">{t("Pendaftaran ditutup")}</StatusPill>
                              ) : almostFull ? (
                                <StatusPill tone="warning">{t("Hampir Penuh")}</StatusPill>
                              ) : (
                                <StatusPill tone="success">{t("Tersedia")}</StatusPill>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {alreadyBooked && bookingId ? (
                                progressDates.has(dateKey) ? (
                                  <span className="text-xs text-muted-foreground">
                                    {t("Progress tercatat")}
                                  </span>
                                ) : (
                                  <CancelBookingButton bookingId={bookingId} />
                                )
                              ) : wasCancelled ? (
                                <span className="text-xs text-muted-foreground">
                                  {t("Ditutup")}
                                </span>
                              ) : (
                                canPick &&
                                event.activityId && (
                                  <SelfBookButton
                                    activityId={event.activityId}
                                    date={dateKey}
                                    scheme={scheme}
                                    hybridSeats={isHybrid ? { luringFull, asyncFull } : null}
                                    blocked={!!block}
                                    fillDeadlineHours={deadlineHours}
                                  />
                                )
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
                  <h2 className="text-sm font-semibold text-foreground">{t("Jadwal Mendatang")}</h2>
                </div>
                <div className="overflow-x-auto rounded-2xl border border-border bg-background shadow-sm">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="px-4 py-3">{t("Tanggal")}</th>
                        <th className="px-4 py-3">{t("Waktu")}</th>
                        <th className="px-4 py-3">{t("Tenggat Riwayat")}</th>
                        <th className="px-4 py-3">{t("Lokasi")}</th>
                        <th className="px-4 py-3">{t("Mode")}</th>
                        <th className="px-4 py-3">{t("Aksi")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {upcomingBookings.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                            {t("Belum ada jadwal terdaftar.")}
                          </td>
                        </tr>
                      ) : (
                        upcomingBookings.map((booking, index) => {
                          const deadlineHours = resolveFillDeadlineHours(booking.fillDeadlineHours);
                          const startsAtMs = new Date(
                            `${booking.date}T${booking.startTime}:00+07:00`,
                          ).getTime();
                          const deadlineAtMs = booking.isManual
                            ? booking.fillUntil
                              ? new Date(booking.fillUntil).getTime()
                              : null
                            : startsAtMs - deadlineHours * HOUR_MS;
                          const deadlineTarget =
                            deadlineAtMs !== null
                              ? formatDeadlineTargetWib(locale, deadlineAtMs)
                              : null;
                          const hasFilledProgress = progressDates.has(booking.date);
                          const deadlinePassed = deadlineAtMs !== null && nowMs >= deadlineAtMs;
                          return (
                            <tr
                              key={booking.bookingId}
                              className={`border-b border-border last:border-0 ${index % 2 === 1 ? "bg-muted/20" : ""}`}
                            >
                              <td className="whitespace-nowrap px-4 py-3 font-medium text-foreground">
                                {formatDate(locale, booking.date)}
                                {booking.isManual && (
                                  <p className="mt-0.5 text-xs font-normal text-muted-foreground">
                                    {t("Bimbingan manual, dicatat dosen")}
                                  </p>
                                )}
                                {booking.invitedByName && (
                                  <p className="mt-0.5 flex items-center gap-1 text-xs font-normal text-muted-foreground">
                                    <Users className="h-3 w-3" />
                                    {t("Diundang oleh {name}", { name: booking.invitedByName })}
                                  </p>
                                )}
                                {booking.teammates.length > 0 && (
                                  <p className="mt-0.5 flex items-center gap-1 text-xs font-normal text-muted-foreground">
                                    <Users className="h-3 w-3" />
                                    {t("Bersama: {names}", {
                                      names: booking.teammates.map((mate) => mate.name).join(", "),
                                    })}
                                  </p>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                                {booking.startTime} - {booking.endTime}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                                {deadlineTarget ? (
                                  <>
                                    <div
                                      className={
                                        !hasFilledProgress && !deadlinePassed
                                          ? "font-medium text-amber-700 dark:text-amber-300"
                                          : "text-foreground"
                                      }
                                    >
                                      {deadlineTarget.dateLabel} · {deadlineTarget.timeLabel}
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs">
                                      {!booking.isManual && (
                                        <span>{t("H-{hours} jam", { hours: deadlineHours })}</span>
                                      )}
                                      {hasFilledProgress ? (
                                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                          {booking.isManual ? "" : "· "}
                                          {t("Riwayat terisi")}
                                        </span>
                                      ) : !deadlinePassed ? (
                                        <span className="font-medium text-amber-700 dark:text-amber-300">
                                          {booking.isManual ? "" : "· "}
                                          {t("Belum diisi")}
                                        </span>
                                      ) : null}
                                    </div>
                                  </>
                                ) : (
                                  "-"
                                )}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {booking.location || "-"}
                              </td>
                              <td className="px-4 py-3">
                                {booking.bimbinganMode === "hybrid" && booking.seatMode ? (
                                  <SeatModeBadge seatMode={booking.seatMode} t={t} />
                                ) : (
                                  <BimbinganModeBadge mode={booking.bimbinganMode} t={t} />
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-col items-start gap-2">
                                  <SeatModeSwitch booking={booking} now={nowMs} />
                                  {progressDates.has(booking.date) ? (
                                    <span className="text-xs text-muted-foreground">
                                      {t("Progress tercatat")}
                                    </span>
                                  ) : (
                                    <CancelBookingButton bookingId={booking.bookingId} />
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {noShowBookings.length > 0 && (
                <div>
                  <h2 className="mb-2 text-sm font-semibold text-foreground">
                    {t("Jadwal Dibatalkan")}
                  </h2>
                  <p className="mb-2 text-xs text-muted-foreground">
                    {t(
                      "Dibatalkan otomatis jika riwayat tidak diisi sebelum batas waktu sesi yang ditetapkan dosen, atau dibatalkan dosen. Sesi yang dibatalkan tidak dihitung sebagai bimbingan.",
                    )}
                  </p>
                  <div className="overflow-x-auto rounded-2xl border border-border bg-background shadow-sm">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="px-4 py-3">{t("Tanggal")}</th>
                          <th className="px-4 py-3">{t("Waktu")}</th>
                          <th className="px-4 py-3">{t("Lokasi")}</th>
                          <th className="px-4 py-3">{t("Keterangan")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {noShowBookings.map((booking, index) => (
                          <tr
                            key={booking.bookingId}
                            className={`border-b border-border text-muted-foreground last:border-0 ${index % 2 === 1 ? "bg-muted/20" : ""}`}
                          >
                            <td className="whitespace-nowrap px-4 py-3">
                              {formatDate(locale, booking.date)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              {booking.startTime} - {booking.endTime}
                            </td>
                            <td className="px-4 py-3">{booking.location || "-"}</td>
                            <td className="px-4 py-3">
                              {booking.cancelledAt ? (
                                <span>
                                  {t("Dibatalkan dosen")}
                                  {booking.cancelledReason ? `: ${booking.cancelledReason}` : ""}
                                </span>
                              ) : booking.lateFillUntil ? (
                                new Date(booking.lateFillUntil).getTime() > nowMs ? (
                                  <a
                                    href="/dashboard-mahasiswa/riwayat"
                                    className="font-semibold text-emerald-600 hover:underline"
                                  >
                                    {t("Dibuka dosen, lengkapi riwayat")}
                                  </a>
                                ) : (
                                  t("Batas waktu lewat")
                                )
                              ) : (
                                t("Ditutup")
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div>
                <h2 className="mb-2 text-sm font-semibold text-foreground">
                  {t("Riwayat Jadwal")}
                </h2>
                <div className="overflow-x-auto rounded-2xl border border-border bg-background shadow-sm">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="px-4 py-3">{t("Tanggal")}</th>
                        <th className="px-4 py-3">{t("Waktu")}</th>
                        <th className="px-4 py-3">{t("Lokasi")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pastBookings.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">
                            {t("Belum ada riwayat jadwal.")}
                          </td>
                        </tr>
                      ) : (
                        pastBookings.map((booking, index) => (
                          <tr
                            key={booking.bookingId}
                            className={`border-b border-border text-muted-foreground last:border-0 ${index % 2 === 1 ? "bg-muted/20" : ""}`}
                          >
                            <td className="whitespace-nowrap px-4 py-3">
                              {formatDate(locale, booking.date)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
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

        <div className="flex flex-col gap-6">
          <div
            className="rounded-2xl border border-border bg-background p-5 shadow-sm"
            data-tour="jadwal-anda-card"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <CalendarClock className="h-4 w-4 text-primary" />
                {t("Jadwal Anda")}
              </h2>
              <Link
                href={tabHref("saya")}
                className="shrink-0 text-xs font-semibold text-primary hover:underline"
              >
                {t("Lihat Semua →")}
              </Link>
            </div>

            {nextBooking && nextBookingTile ? (
              <>
                <div className="rounded-xl bg-primary/5 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-lg border border-border bg-background py-2 text-center">
                      <p className="text-[11px] font-semibold text-primary">
                        {nextBookingTile.weekday}
                      </p>
                      <p className="text-lg font-bold leading-tight text-foreground">
                        {nextBookingTile.day}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {nextBookingTile.monthYear}
                      </p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="wrap-break-word text-sm font-semibold text-foreground">
                          {nextBooking.title}
                        </p>
                        <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          {t("Terjadwal")}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-col gap-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          {nextBooking.startTime} - {nextBooking.endTime}
                        </span>
                        {nextBooking.location && (
                          <span className="flex items-center gap-1.5">
                            <LocationIcon location={nextBooking.location} />
                            {nextBooking.location}
                          </span>
                        )}
                        {nextBookingProgress?.notes && (
                          <span className="flex items-start gap-1.5">
                            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span className="line-clamp-2">
                              {t("Topik:")} {nextBookingProgress.notes}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link
                    href="/dashboard-mahasiswa/riwayat"
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-primary/30 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/5"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {t("Lihat Detail")}
                  </Link>
                  {nextBookingHasProgress ? (
                    <span className="flex items-center justify-center text-center text-xs text-muted-foreground">
                      {t("Progress sudah tercatat.")}
                    </span>
                  ) : (
                    <CancelBookingButton
                      bookingId={nextBooking.bookingId}
                      label={t("Batalkan Jadwal")}
                      showIcon
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:hover:bg-red-950"
                    />
                  )}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t("Belum ada jadwal yang dipilih.")}</p>
            )}
          </div>

          <div
            className="rounded-2xl border border-border bg-background p-5 shadow-sm"
            data-tour="jadwal-keterangan-status"
          >
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" />
              {t("Keterangan Status")}
            </h2>
            <ul className="flex flex-col gap-2.5 text-sm">
              {(["success", "warning", "danger", "primary", "muted"] as const).map((tone) => (
                <li key={tone} className="flex items-start gap-2.5">
                  <span
                    className={`mt-1 h-2 w-2 shrink-0 rounded-full ${STATUS_TONES[tone].dot}`}
                  />
                  <span>
                    <span className="font-medium text-foreground">
                      {t(STATUS_TONES[tone].label)}.
                    </span>{" "}
                    <span className="text-muted-foreground">
                      {t(STATUS_TONES[tone].description)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
              <ListChecks className="h-4 w-4 text-primary" />
              {t("Panduan Singkat")}
            </h2>
            <ol className="flex flex-col gap-3 text-sm">
              {[
                t("Pilih slot bimbingan yang tersedia pada tab Jadwal Tersedia."),
                t(
                  "Isi Riwayat Bimbingan sebelum batas waktu yang tertera pada masing-masing sesi.",
                ),
                t("Kalau Riwayat belum diisi tepat waktu, jadwal otomatis dibatalkan."),
              ].map((step, index) => (
                <li key={step} className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    {index + 1}
                  </span>
                  <span className="text-muted-foreground">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
