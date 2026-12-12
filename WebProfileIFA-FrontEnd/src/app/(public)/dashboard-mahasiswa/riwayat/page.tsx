import { StudentPageHeader } from "@/app/(public)/dashboard-mahasiswa/_components/StudentPageHeader";
import { type Locale, intlTag } from "@/i18n/config";
import { getT } from "@/i18n/server";
import { msg } from "@/i18n/translate";
import { getCurrentUser } from "@/lib/userSession";
import {
  getMyBookings,
  getMyDocuments,
  getMyPlagiarismCheck,
  getMyRevisions,
  getMyThesisLogbooks,
  getMyThesisProfile,
  getMyThesisProgress,
} from "@/utils/api";
import type { DriveStep } from "driver.js";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  Lightbulb,
} from "lucide-react";
import Link from "next/link";
import { PageTour } from "../_components/PageTour";
import { DokumenList } from "./DokumenList";
import { LogbookSubmitDialog } from "./LogbookSubmitDialog";
import { ThesisProgressForm } from "./ThesisProgressForm";
import { ThesisProgressList } from "./ThesisProgressList";

function formatLongDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function formatUntil(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function StatCard({
  icon: Icon,
  label,
  value,
  caption,
  accent,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  caption: string;
  accent: string;
}) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-border bg-background p-5 shadow-sm">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${accent}`}>
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-xl font-semibold text-foreground">{value}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{caption}</p>
      </div>
    </div>
  );
}

const TIPS = [
  {
    title: msg("Catat progress segera setelah sesi"),
    description: msg(
      "Isi selagi masih segar diingat — jangan tunggu sampai mendekati batas waktu.",
    ),
  },
  {
    title: msg("Unggah dokumen terbaru"),
    description: msg("Pastikan dokumen yang diunggah adalah versi terkini dari pekerjaan kamu."),
  },
  {
    title: msg("Tulis progress secara ringkas"),
    description: msg("Catat poin-poin penting dari hasil bimbingan agar mudah ditinjau kembali."),
  },
];

export default async function RiwayatBimbinganPage() {
  const { t, locale } = await getT();
  const user = await getCurrentUser();
  if (!user) return null;

  const [{ profile }, progress, bookings, documents, revisions, logbooks, plagiarism] =
    await Promise.all([
      getMyThesisProfile(user.email),
      getMyThesisProgress(user.email),
      getMyBookings(user.email),
      getMyDocuments(user.email),
      getMyRevisions(user.email),
      getMyThesisLogbooks(user.email),
      getMyPlagiarismCheck(user.email),
    ]);
  if (!profile) return null;

  // This page renders on the server once per request, so reading the clock here
  // is exactly what is wanted; the purity rule is aimed at client re-renders.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const todayKey = new Date(now).toISOString().slice(0, 10);
  const usedDates = new Set(progress.map((entry) => entry.date.slice(0, 10)));
  // An auto-cancelled booking is closed — unless the dosen granted its one-time
  // 24h late-fill and that window is still open. A session the dosen added the
  // student to after it had ended carries the same kind of window on a booking
  // that is still active. (The backend enforces this; this only decides what
  // the form offers.)
  const lateWindowOpen = (booking: (typeof bookings)[number]) =>
    Boolean(booking.lateFillUntil && new Date(booking.lateFillUntil).getTime() > now);
  // A seat the dosen added for a session still to come is filled after the
  // session: it stays on offer until its deadline (24h after the session ends),
  // also once its date has passed.
  const dosenWindowOpen = (booking: (typeof bookings)[number]) =>
    Boolean(booking.fillUntil && new Date(booking.fillUntil).getTime() > now);
  const availableBookings = bookings
    .filter(
      (booking) =>
        !usedDates.has(booking.date) &&
        (booking.lateFillUntil
          ? lateWindowOpen(booking)
          : !booking.noShowAt && (booking.date >= todayKey || dosenWindowOpen(booking))),
    )
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((booking) => ({
      date: booking.date,
      startTime: booking.startTime,
      endTime: booking.endTime,
      lateFillUntil: lateWindowOpen(booking) ? (booking.lateFillUntil ?? undefined) : undefined,
    }));
  const lateOpenBookings = availableBookings.filter((booking) => booking.lateFillUntil);
  const bookedDates = bookings
    .filter((booking) => !booking.noShowAt || lateWindowOpen(booking))
    .map((booking) => booking.date);

  const latestProgress = [...progress].sort((a, b) => b.date.localeCompare(a.date))[0];

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=riwayat-late-fill-warning]",
      popover: {
        title: t("Batas waktu pengisian"),
        description: t(
          "Ingat aturan batas waktu sesi ini — lewat batas waktu, jadwal otomatis dibatalkan dan tidak bisa diisi lagi.",
        ),
      },
    },
    {
      element: "[data-tour=riwayat-catat-progress]",
      popover: {
        title: t("Catat progress baru"),
        description: t(
          "Setelah bimbingan selesai, catat progres dan unggah dokumennya di sini — ini yang nanti masuk ke riwayat dan progress TA kamu.",
        ),
      },
    },
    {
      element: "[data-tour=riwayat-submit-logbook]",
      popover: {
        title: t("Ajukan Logbook"),
        description: t(
          "Kalau sesi yang sudah tercatat sudah cukup, ajukan sebagai logbook resmi untuk direview dosen pembimbing.",
        ),
      },
    },
    {
      element: "[data-tour=riwayat-daftar]",
      popover: {
        title: t("Daftar riwayat bimbingan"),
        description: t(
          "Semua sesi yang pernah kamu catat tampil di sini, lengkap dengan status dan catatan dari dosen.",
        ),
      },
    },
    {
      element: "[data-tour=riwayat-ringkasan-progress]",
      popover: {
        title: t("Ringkasan Progress"),
        description: t(
          "Persentase ini dihitung otomatis dari riwayat bimbingan dan dokumen yang sudah kamu kumpulkan.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <StudentPageHeader
        title={<>{t("Riwayat Bimbingan")}</>}
        description={
          <>
            {t(
              "Catat progres setiap sesi bimbingan, simpan dokumen, dan lihat riwayat revisi kamu.",
            )}
          </>
        }
      />
      <PageTour pageKey="riwayat-bimbingan" steps={tourSteps} />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={Calendar}
          label={t("Total Bimbingan")}
          value={t("{count} sesi", { count: progress.length })}
          // Math.max guards against progress entries left over from a
          // booking that no longer exists (e.g. removed by an admin after
          // the fact) — bookings.length alone could otherwise read as a
          // denominator smaller than the numerator.
          caption={t("dari {count} sesi yang dijadwalkan", {
            count: Math.max(bookings.length, progress.length),
          })}
          accent="bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
        />
        <StatCard
          icon={FileText}
          label={t("Dokumen Tercatat")}
          value={`${documents.length} file`}
          caption={t("dokumen terkait bimbingan")}
          accent="bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
        />
        <StatCard
          icon={Clock}
          label={t("Status Terakhir")}
          value={latestProgress ? t(latestProgress.status) : t("Belum ada")}
          caption={
            latestProgress?.dosenNotes
              ? t("Sudah direview dosen")
              : latestProgress
                ? t("Menunggu verifikasi dosen")
                : t("Belum ada progress dicatat")
          }
          accent="bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <div
            className="flex gap-3 rounded-xl border border-amber-300/50 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100"
            data-tour="riwayat-late-fill-warning"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              {t("Isi riwayat bimbingan paling lambat sesuai")}{" "}
              <strong>{t("batas waktu sesi (default 24 jam sebelum jadwal dimulai)")}</strong>{" "}
              {t(
                "— kalau belum diisi sampai batas itu, jadwal otomatis dibatalkan dan kamu tidak bisa mengisi riwayat lagi untuk tanggal tersebut.",
              )}
            </p>
          </div>

          {lateOpenBookings.map((booking) => (
            <div
              key={booking.date}
              className="flex gap-3 rounded-xl border border-emerald-300/60 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                {t("Dosen membuka kembali pengisian riwayat untuk")}{" "}
                <strong>{formatLongDate(locale, booking.date)}</strong>
                {t(". Lengkapi riwayat dan dokumennya sebelum")}{" "}
                <strong>{formatUntil(locale, booking.lateFillUntil as string)} WIB</strong>
                {t(
                  ". Setelah itu tidak bisa diisi lagi dan tanggal tersebut dianggap tidak ada bimbingan.",
                )}
              </p>
            </div>
          ))}

          <div id="catat-progress" className="scroll-mt-24" data-tour="riwayat-catat-progress">
            <ThesisProgressForm availableBookings={availableBookings} />
          </div>

          <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <h2 className="font-heading text-lg text-foreground">{t("Riwayat")}</h2>
              <div data-tour="riwayat-submit-logbook">
                <LogbookSubmitDialog
                  summary={logbooks}
                  profile={profile}
                  progress={progress}
                  bookedDates={bookings.map((booking) => booking.date)}
                  plagiarism={plagiarism}
                />
              </div>
            </div>
            <div data-tour="riwayat-daftar">
              <ThesisProgressList
                items={progress}
                bookedDates={bookedDates}
                revisions={revisions}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg text-foreground">{t("Dokumen TA")}</h2>
              <Link
                href="/dashboard-mahasiswa/dokumen"
                className="shrink-0 text-xs font-semibold text-primary hover:underline"
              >
                {t("Lihat semua di Dokumen Tugas Akhir →")}
              </Link>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Dokumen yang ditambahkan lewat form “Catat progress baru” di atas.")}
            </p>
            <DokumenList items={documents} />
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div
            className="rounded-2xl border border-border bg-background p-5 shadow-sm"
            data-tour="riwayat-ringkasan-progress"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">{t("Ringkasan Progress")}</h2>
            </div>
            <p className="text-xs text-muted-foreground">{t("Progress TA")}</p>
            <p className="mt-0.5 text-2xl font-bold text-foreground">{profile.percent}%</p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${profile.percent}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {t("Berdasarkan riwayat bimbingan dan dokumen.")}
            </p>

            <div className="mt-4 flex items-start gap-2.5 border-t border-border pt-4">
              <Layers className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="text-xs text-muted-foreground">{t("Tahap Saat Ini")}</p>
                <p className="text-sm font-semibold text-foreground">
                  {profile.phase ? t(profile.phase) : t("Belum ada dokumen")}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="text-xs text-muted-foreground">{t("Status")}</p>
                <span className="mt-0.5 inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-400">
                  {t(profile.stageLabel)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
            <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-foreground">
              <Lightbulb className="h-4 w-4 text-primary" />
              {t("Tips")}
            </h2>
            <p className="mb-3 text-xs text-muted-foreground">
              {t("Agar proses bimbingan berjalan lebih efektif.")}
            </p>
            <ol className="flex flex-col gap-3">
              {TIPS.map((tip, index) => (
                <li key={tip.title} className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-foreground">{t(tip.title)}</p>
                    <p className="text-xs text-muted-foreground">{t(tip.description)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
