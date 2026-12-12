import { type Locale, intlTag } from "@/i18n/config";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import { DashboardWelcomeHero } from "@/components/dashboard/DashboardWelcomeHero";
import { getPublicCalendarEvents } from "@/lib/google-calendar";
import { RichText } from "@/lib/rich-text";
import { getCurrentUser } from "@/lib/userSession";
import {
  getMyAnnouncements,
  getMyBookings,
  getMyPlagiarismCheck,
  getMyPlagiarismCheckHistory,
  getMyThesisApprovalLetters,
  getMyThesisLogbooks,
  getMyThesisProfile,
  getMyThesisProgress,
  getScheduleEvents,
} from "@/utils/api";
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Download,
  Eye,
  FileSignature,
  FileText,
  FolderCheck,
  MapPin,
  Megaphone,
  MessageSquareText,
  ShieldCheck,
  TrendingUp,
  UploadCloud,
} from "lucide-react";
import type { DriveStep } from "driver.js";
import Link from "next/link";
import MonthlyCalendar from "../_components/calendar/monthly-calendar";
import { GuidanceCharts } from "./_components/GuidanceCharts";
import { CancelBookingButton } from "./_components/CancelBookingButton";
import { StatusBadge } from "./_components/StatusBadge";
import { PROGRESS_STATUS_STYLES } from "./_components/status-styles";
import { PageTour } from "./_components/PageTour";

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

function formatDateTile(value: string, locale: Locale) {
  const date = new Date(value);
  const tag = intlTag(locale);
  return {
    weekday: new Intl.DateTimeFormat(tag, { weekday: "long", timeZone: "UTC" }).format(date),
    day: new Intl.DateTimeFormat(tag, { day: "numeric", timeZone: "UTC" }).format(date),
    monthYear: new Intl.DateTimeFormat(tag, {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(date),
  };
}

function formatNoteDate(value: string, locale: Locale) {
  const date = new Date(value);
  const tag = intlTag(locale);
  return {
    dayMonth: new Intl.DateTimeFormat(tag, {
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    }).format(date),
    year: new Intl.DateTimeFormat(tag, { year: "numeric", timeZone: "UTC" }).format(date),
  };
}

// Shared by every "status of my latest submission" stat card (Turnitin,
// Logbook, Surat Persetujuan) — they all use the same three-status
// vocabulary (Menunggu/Perlu Revisi/Disetujui) and the same styling.
const REVIEW_STATUS_DISPLAY: Record<string, { label: string; accent: string }> = {
  Menunggu: {
    label: msg("Menunggu Review"),
    accent: "bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-400",
  },
  "Perlu Revisi": {
    label: msg("Perlu Revisi"),
    accent: "bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400",
  },
  Disetujui: {
    label: msg("Disetujui"),
    accent: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400",
  },
};
const NOT_SUBMITTED_STATUS_DISPLAY = {
  label: msg("Belum Diajukan"),
  accent: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
};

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
  const { t, locale } = await getT();
  const user = await getCurrentUser();
  if (!user) return null;

  const current = currentJakartaMonth();
  const { month: monthParam } = await searchParams;
  const selected = selectedMonth(monthParam, current);

  const [
    { profile },
    progress,
    bookings,
    calendar,
    scheduleResult,
    plagiarismCheck,
    plagiarismHistory,
    announcements,
    logbooks,
    approvalLetters,
  ] = await Promise.all([
    getMyThesisProfile(user.email),
    getMyThesisProgress(user.email),
    getMyBookings(user.email),
    getPublicCalendarEvents(selected.year, selected.month),
    getScheduleEvents(selected.year, selected.month),
    getMyPlagiarismCheck(user.email),
    getMyPlagiarismCheckHistory(user.email),
    getMyAnnouncements(user.email),
    getMyThesisLogbooks(user.email),
    getMyThesisApprovalLetters(user.email),
  ]);
  if (!profile) return null;

  const plagiarismStatusDisplay = plagiarismCheck
    ? (REVIEW_STATUS_DISPLAY[plagiarismCheck.status] ?? {
        label: plagiarismCheck.status,
        accent: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
      })
    : NOT_SUBMITTED_STATUS_DISPLAY;

  const latestLogbook = logbooks?.logbooks[0];
  const logbookStatusDisplay = latestLogbook
    ? (REVIEW_STATUS_DISPLAY[latestLogbook.status] ?? {
        label: latestLogbook.status,
        accent: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
      })
    : NOT_SUBMITTED_STATUS_DISPLAY;

  const latestApprovalLetter = approvalLetters?.letters[0];
  const approvalLetterStatusDisplay = latestApprovalLetter
    ? (REVIEW_STATUS_DISPLAY[latestApprovalLetter.status] ?? {
        label: latestApprovalLetter.status,
        accent: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
      })
    : NOT_SUBMITTED_STATUS_DISPLAY;
  const bapDocumentCount = plagiarismHistory.length;
  const notedProgressCount = progress.filter((entry) => entry.dosenNotes?.trim()).length;

  const today = new Date().toISOString().slice(0, 10);
  const todayJakarta = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
    new Date(),
  );
  const activeBookings = bookings.filter((booking) => !booking.noShowAt && !booking.cancelledAt);
  const upcoming = activeBookings
    .filter((booking) => booking.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const nextBooking = upcoming[0];
  const recentProgress = progress.slice(0, 3);
  const progressDates = new Set(progress.map((entry) => entry.date.slice(0, 10)));
  const nextBookingHasProgress = nextBooking ? progressDates.has(nextBooking.date) : false;
  const nextBookingProgress = nextBooking
    ? progress.find((entry) => entry.date.slice(0, 10) === nextBooking.date)
    : undefined;
  const nextBookingTile = nextBooking ? formatDateTile(nextBooking.date, locale) : null;

  const scheduleEvents = scheduleResult.events;
  const calendarEvents =
    calendar.status === "ready"
      ? [...calendar.events, ...scheduleEvents].sort((a, b) => a.start.localeCompare(b.start))
      : scheduleEvents;

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=dashboard-stat-cards]",
      popover: {
        title: t("Ringkasan status kamu"),
        description: t(
          "Kartu-kartu ini merangkum status setiap bagian Tugas Akhir kamu. Klik salah satu untuk langsung masuk ke halamannya.",
        ),
      },
    },
    {
      element: "[data-tour=dashboard-next-booking]",
      popover: {
        title: t("Jadwal bimbingan berikutnya"),
        description: t(
          "Sesi bimbingan terdekat yang sudah kamu booking tampil di sini, lengkap dengan opsi untuk mengunggah dokumen atau membatalkan.",
        ),
      },
    },
    {
      element: "[data-tour=dashboard-announcements]",
      popover: {
        title: t("Pengumuman"),
        description: t(
          "Info penting dari dosen pembimbing atau admin muncul di sini — yang ditandai merah artinya mendesak.",
        ),
      },
    },
    {
      element: "[data-tour=dashboard-panduan-link]",
      popover: {
        title: t("Belum paham alurnya?"),
        description: t(
          "Klik banner ini kapan saja untuk membaca panduan lengkap mekanisme bimbingan dari awal sampai sidang.",
        ),
      },
    },
    {
      element: "[data-tour=dashboard-calendar]",
      popover: {
        title: t("Kalender dosen pembimbing"),
        description: t(
          "Lihat jadwal lengkap dosen pembimbing kamu di sini, termasuk slot yang sudah kamu booking dan tanggal progress yang sudah tercatat.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageTour pageKey="dashboard-home" steps={tourSteps} />
      <DashboardWelcomeHero
        animatedSky
        name={profile.name || profile.nim}
        eyebrow={t("Dashboard Bimbingan")}
        description={t(
          "Semangat menyelesaikan Tugas Akhir! Pantau progres, jadwal, dan catatan dari dosen pembimbing di satu tempat.",
        )}
        facts={[
          { label: t("Bimbingan tercatat"), value: String(progress.length) },
          { label: t("Progress TA"), value: `${profile.percent}%` },
          { label: t("Jadwal mendatang"), value: String(upcoming.length) },
        ]}
        locale={locale}
      />

      {announcements.length > 0 && (
        <section
          data-tour="dashboard-announcements"
          aria-labelledby="announcements-heading"
          className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-5"
        >
          <h2
            id="announcements-heading"
            className="flex items-center gap-2 font-heading text-lg text-foreground"
          >
            <Megaphone className="h-5 w-5 text-primary" />
            {t("Pengumuman")}
          </h2>
          <ul className="flex flex-col gap-3">
            {announcements.slice(0, 3).map((announcement) => (
              <li
                key={announcement.id}
                className={`rounded-xl border p-4 ${
                  announcement.urgent
                    ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/20"
                    : "border-border bg-muted/40"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {announcement.urgent && (
                    <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
                      {t("Penting")}
                    </span>
                  )}
                  <h3 className="font-semibold text-foreground">{announcement.title}</h3>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {new Intl.DateTimeFormat(intlTag(locale), {
                    dateStyle: "long",
                    timeZone: "Asia/Jakarta",
                  }).format(new Date(announcement.createdAt))}
                </p>
                <RichText text={announcement.body} className="mt-2 text-sm text-foreground" />
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link
        href="/dashboard-mahasiswa/panduan"
        data-tour="dashboard-panduan-link"
        // This card (and the other links below it) are on-screen the moment
        // the dashboard mounts, so default prefetching would fire an RSC
        // request for each of them — running that page's own backend calls —
        // right as the dashboard is also loading, on every single login.
        prefetch={false}
        className="flex items-center gap-3 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-4 text-sm text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10"
      >
        <BookOpen className="h-5 w-5 shrink-0 text-primary" />
        <span>
          {t("Belum paham alur bimbingan semester ini?")}{" "}
          <span className="font-semibold text-primary">
            {t("Baca Panduan Mekanisme Bimbingan →")}
          </span>
        </span>
      </Link>

      <div className="grid gap-4 sm:grid-cols-2" data-tour="dashboard-stat-cards">
        <StatCard
          icon={ClipboardList}
          label={t("Bimbingan Tercatat")}
          value={t("{count} kali", { count: progress.length })}
          accent="bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
        />
        <Link href="/dashboard-mahasiswa/riwayat" prefetch={false}>
          <StatCard
            icon={MessageSquareText}
            label={t("Catatan Dosen")}
            value={`${notedProgressCount}/${progress.length}`}
            accent="bg-purple-100 text-purple-600 dark:bg-purple-950 dark:text-purple-400"
          />
        </Link>
        <StatCard
          icon={TrendingUp}
          label={t("Progress TA")}
          value={`${profile.percent}%`}
          accent="bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
        />
        <StatCard
          icon={CheckCircle2}
          label={t("Tahap Saat Ini")}
          value={t(profile.stageLabel)}
          accent="bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400"
        />
        <Link href="/dashboard-mahasiswa/plagiarisme" prefetch={false}>
          <StatCard
            icon={ShieldCheck}
            label={t("Status Ajuan Cek Turnitin")}
            value={t(plagiarismStatusDisplay.label)}
            accent={plagiarismStatusDisplay.accent}
          />
        </Link>
        <Link href="/dashboard-mahasiswa/logbook" prefetch={false}>
          <StatCard
            icon={ClipboardCheck}
            label={t("Status Logbook Bimbingan")}
            value={t(logbookStatusDisplay.label)}
            accent={logbookStatusDisplay.accent}
          />
        </Link>
        <Link href="/dashboard-mahasiswa/logbook" prefetch={false}>
          <StatCard
            icon={FileSignature}
            label={t("Status Surat Persetujuan")}
            value={t(approvalLetterStatusDisplay.label)}
            accent={approvalLetterStatusDisplay.accent}
          />
        </Link>
        <Link href="/dashboard-mahasiswa/dokumen-bap" prefetch={false}>
          <StatCard
            icon={FolderCheck}
            label={t("Dokumen BAP")}
            value={t("{count} dokumen", { count: bapDocumentCount })}
            accent="bg-teal-100 text-teal-600 dark:bg-teal-950 dark:text-teal-400"
          />
        </Link>
      </div>

      <GuidanceCharts
        entries={progress.map((entry) => ({
          date: entry.date,
          status: entry.status,
          category: entry.category,
          hasDosenNotes: Boolean(entry.dosenNotes?.trim()),
        }))}
        todayIso={todayJakarta}
        progressPercent={profile.percent}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <div
          className="rounded-2xl border border-border bg-background p-5 shadow-sm"
          data-tour="dashboard-next-booking"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              <h2 className="font-heading text-lg text-foreground">
                {t("Jadwal Bimbingan Berikutnya")}
              </h2>
            </div>
            <Link
              href="/dashboard-mahasiswa/jadwal"
              prefetch={false}
              className="shrink-0 text-xs font-semibold text-primary hover:underline"
            >
              {t("Lihat Semua Jadwal →")}
            </Link>
          </div>

          {nextBooking && nextBookingTile ? (
            <>
              <div className="mt-3 rounded-xl bg-primary/5 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex gap-4">
                    <div className="flex w-20 shrink-0 flex-col items-center justify-center rounded-lg border border-border bg-background py-2 text-center">
                      <p className="text-xs font-semibold text-primary">
                        {nextBookingTile.weekday}
                      </p>
                      <p className="text-2xl font-bold leading-tight text-foreground">
                        {nextBookingTile.day}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {nextBookingTile.monthYear}
                      </p>
                    </div>
                    <div className="flex flex-col justify-center gap-1.5 text-sm text-foreground">
                      <span className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        {nextBooking.startTime} - {nextBooking.endTime} WIB
                      </span>
                      {nextBooking.location && (
                        <span className="flex items-center gap-2">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          {nextBooking.location}
                        </span>
                      )}
                      <span className="flex items-center gap-2">
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        {nextBooking.title}
                      </span>
                    </div>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t("Terjadwal")}
                  </span>
                </div>

                {nextBookingProgress?.fileName && (
                  <div className="mt-4 border-t border-border pt-3">
                    <p className="mb-2 text-xs font-semibold text-foreground">
                      {t("Dokumen untuk sesi ini")}
                    </p>
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background p-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="h-5 w-5 shrink-0 text-red-500" />
                        <p className="truncate text-sm font-medium text-foreground">
                          {nextBookingProgress.fileName}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <a
                          href={`/api/thesis-progress/${nextBookingProgress.id}/file`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/5"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {t("Lihat")}
                        </a>
                        <a
                          href={`/api/thesis-progress/${nextBookingProgress.id}/file`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {t("Download")}
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link
                  href="/dashboard-mahasiswa/riwayat"
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/5"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  {t("Lihat Detail")}
                </Link>
                {nextBookingHasProgress ? (
                  <span className="text-xs text-muted-foreground">
                    {t("Progress sudah tercatat untuk sesi ini.")}
                  </span>
                ) : (
                  <>
                    <Link
                      href="/dashboard-mahasiswa/riwayat"
                      prefetch={false}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/5"
                    >
                      <UploadCloud className="h-3.5 w-3.5" />
                      {t("Upload Dokumen Baru")}
                    </Link>
                    <CancelBookingButton
                      bookingId={nextBooking.bookingId}
                      label={t("Batalkan Jadwal")}
                    />
                  </>
                )}
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              {t("Belum ada jadwal terdaftar.")}{" "}
              <Link
                href="/dashboard-mahasiswa/jadwal"
                prefetch={false}
                className="font-semibold text-primary hover:underline"
              >
                {t("Daftar jadwal →")}
              </Link>
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-primary" />
              <h2 className="font-heading text-lg text-foreground">{t("Catatan Terbaru")}</h2>
            </div>
            <Link
              href="/dashboard-mahasiswa/riwayat"
              prefetch={false}
              className="shrink-0 text-xs font-semibold text-primary hover:underline"
            >
              {t("Lihat Semua Riwayat →")}
            </Link>
          </div>
          {recentProgress.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {t("Belum ada progress tercatat.")}
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-4">
              {recentProgress.map((entry) => {
                const noteDate = formatNoteDate(entry.date, locale);
                const dotClass = (
                  PROGRESS_STATUS_STYLES[entry.status] ?? PROGRESS_STATUS_STYLES.Menunggu
                ).dot;
                return (
                  <li key={entry.id} className="flex gap-3 text-sm">
                    <div className="w-12 shrink-0 text-center">
                      <p className="font-semibold text-foreground">{noteDate.dayMonth}</p>
                      <p className="text-xs text-muted-foreground">{noteDate.year}</p>
                    </div>
                    <div className="min-w-0 flex-1 border-l border-border pl-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
                        <p className="font-semibold text-foreground">
                          {entry.category ? t(entry.category) : t("Catatan Bimbingan")}
                        </p>
                        <StatusBadge status={entry.status} />
                      </div>
                      {entry.notes && <p className="mt-1 text-muted-foreground">{entry.notes}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div data-tour="dashboard-calendar">
        <div className="mb-3 flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-primary" />
          <h2 className="font-heading text-lg text-foreground">{t("Kalender Dosen Pembimbing")}</h2>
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
          myBookings={activeBookings}
          myProgressDates={progress.map((entry) => entry.date.slice(0, 10))}
          hideDashboardLink
          basePath="/dashboard-mahasiswa"
        />
      </div>
    </div>
  );
}
