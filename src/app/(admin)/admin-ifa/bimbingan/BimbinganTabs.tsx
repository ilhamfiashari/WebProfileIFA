"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { translateActivityMessage } from "@/lib/activity-message";
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  FolderOpen,
  TrendingUp,
  UploadCloud,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AddExtraStudentDialog, bookableSlots } from "./AddExtraStudentDialog";
import { BimbinganActivityChart } from "./BimbinganActivityChart";
import { ImportStudentsCard } from "./ImportStudentsCard";
import { StudentProgressBar } from "./StudentProgressBar";
import { type WeekScheduleItem, WeekScheduleTable } from "./WeekScheduleTable";

// Local shapes instead of importing from "@/lib/adminApi" — that module
// starts with `import "server-only"`, which breaks the client bundle even
// for a type-only import (same reason ProgressStageBars is rendered by the
// server parent and passed in, not imported here: it calls server-side
// getT()).
type MonthlyActivity = React.ComponentProps<typeof BimbinganActivityChart>["data"];
type ThesisDashboardSummary = {
  monthlyActivity: MonthlyActivity;
  progress: {
    studentId: string;
    studentName: string;
    phase: string | null;
    bimbinganCount: number;
    percent: number;
  }[];
  recentActivity: {
    type: "progress" | "completed" | "document" | "booking";
    studentName: string;
    message: string;
    at: string;
  }[];
  followUp: { studentId: string; studentName: string; status: string; note: string }[];
  recentDocuments: {
    studentName: string;
    category: string;
    title: string | null;
    date: string;
    driveLink: string;
  }[];
  weekSchedule: WeekScheduleItem[];
};
type AdminPlagiarismCheck = {
  id: string;
  status: string;
  examDate: string;
  thesisStudent: { nim: string; name: string | null };
};

function formatDate(locale: Locale, value: string) {
  const weekday = new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(value));
  const full = new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
  return `${weekday}, ${full}`;
}

function timeAgo(
  t: (source: string, vars?: Record<string, string | number>) => string,
  value: string,
) {
  const diffMs = Date.now() - new Date(value).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return t("Baru saja");
  if (minutes < 60) return t("{count} menit lalu", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("{count} jam lalu", { count: hours });
  const days = Math.floor(hours / 24);
  return t("{count} hari lalu", { count: days });
}

function CardShell({
  title,
  icon: Icon,
  iconClassName,
  action,
  children,
}: {
  title: string;
  icon: React.ElementType;
  iconClassName?: string;
  action?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
          <Icon
            className={`h-4 w-4 shrink-0 ${iconClassName ?? "text-brand-500"}`}
            strokeWidth={2}
          />
          <span className="truncate">{title}</span>
        </h2>
        {action && (
          <Link
            href={action.href}
            className="shrink-0 text-xs font-medium text-brand-500 hover:underline"
          >
            {action.label} →
          </Link>
        )}
      </div>
      {children}
    </div>
  );
}

const FOLLOWUP_BADGE: Record<string, string> = {
  Terlambat: "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400",
  Revisi: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
  "Tidak Aktif": "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400",
};

const PLAGIARISM_STATUS_BADGE: Record<string, string> = {
  Disetujui: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
  "Perlu Revisi": "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
  Menunggu: "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400",
};

const PREVIEW_LIMIT = 5;

const ACTIVITY_ICON: Record<string, { icon: React.ElementType; className: string }> = {
  document: { icon: FileText, className: "text-brand-500" },
  booking: { icon: CalendarClock, className: "text-warning-500" },
  progress: { icon: Clock, className: "text-blue-light-500" },
  completed: { icon: CheckCircle2, className: "text-success-500" },
};

type Tab = "progress" | "import" | "data";

export function BimbinganTabs({
  summary,
  plagiarismChecks,
  weekSchedule,
  showTodayOnly,
  todayKey,
  progressStageBars,
}: {
  summary: ThesisDashboardSummary;
  plagiarismChecks: AdminPlagiarismCheck[];
  weekSchedule: ThesisDashboardSummary["weekSchedule"];
  showTodayOnly: boolean;
  todayKey: string;
  /** Rendered server-side by the page (it calls getT() itself) and passed
   * down, since a Server Component can't be imported into this client file. */
  progressStageBars: React.ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("progress");
  const [cancelTarget, setCancelTarget] = useState<
    ThesisDashboardSummary["weekSchedule"][number] | null
  >(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  // Add a student outside the quota (typically one left behind by a full slot).
  const [extraOpen, setExtraOpen] = useState(false);
  const [extraNotice, setExtraNotice] = useState("");

  const cancelDialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = cancelDialogRef.current;
    if (!dialog) return;
    if (cancelTarget && !dialog.open) dialog.showModal();
    if (!cancelTarget && dialog.open) dialog.close();
  }, [cancelTarget]);

  const closeCancel = () => {
    if (cancelling) return;
    setCancelTarget(null);
    setCancelReason("");
    setCancelError("");
  };
  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setCancelError("");
    try {
      const response = await fetch(
        `/api/admin/schedule/${encodeURIComponent(cancelTarget.activityId)}/bookings/${encodeURIComponent(cancelTarget.bookingId)}/cancel`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: cancelReason.trim() || undefined }),
        },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
        throw new Error(t(message || "Gagal membatalkan bimbingan."));
      }
      setCancelling(false);
      setCancelTarget(null);
      setCancelReason("");
      router.refresh();
    } catch (caught) {
      setCancelError(caught instanceof Error ? caught.message : t("Gagal membatalkan bimbingan."));
      setCancelling(false);
    }
  };

  const tabs: { key: Tab; icon: React.ElementType; title: string; description: string }[] = [
    {
      key: "progress",
      icon: TrendingUp,
      title: t("Progress & Aktivitas"),
      description: t("Progress dan aktivitas mahasiswa secara lengkap"),
    },
    {
      key: "import",
      icon: UploadCloud,
      title: t("Import Mahasiswa"),
      description: t("Import data mahasiswa dari file Excel"),
    },
    {
      key: "data",
      icon: FolderOpen,
      title: t("Data Mahasiswa"),
      description: t("Dokumen dan link terkait mahasiswa"),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-3">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              aria-pressed={active}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                active
                  ? "border-brand-500 bg-brand-50 dark:border-brand-500 dark:bg-brand-500/10"
                  : "border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-800 dark:bg-white/3 dark:hover:bg-white/5"
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                  active
                    ? "bg-brand-500 text-white"
                    : "bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-gray-400"
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                  {item.title}
                </p>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                  {item.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {tab === "progress" && (
        <div className="flex flex-col gap-6">
          <div className="grid gap-4 lg:grid-cols-2">
            <CardShell title={t("Aktivitas Bimbingan (6 Bulan Terakhir)")} icon={CalendarClock}>
              <BimbinganActivityChart data={summary.monthlyActivity} />
            </CardShell>
            <CardShell title={t("Status Progress TA")} icon={BellRing}>
              {progressStageBars}
            </CardShell>
          </div>

          <CardShell
            title={t("Jadwal Bimbingan Minggu Ini")}
            icon={CalendarClock}
            action={{ href: "/admin-ifa/bimbingan/jadwal", label: t("Lihat Semua Jadwal") }}
          >
            <WeekScheduleTable
              items={weekSchedule}
              showTodayOnly={showTodayOnly}
              todayKey={todayKey}
              canAddStudent={bookableSlots(weekSchedule).length > 0}
              onAddStudent={() => {
                setExtraNotice("");
                setExtraOpen(true);
              }}
              onCancel={setCancelTarget}
              notice={extraNotice}
            />
          </CardShell>

          <div className="grid gap-4 lg:grid-cols-2">
            <CardShell
              title={t("Progress Mahasiswa")}
              icon={Users}
              action={{ href: "/admin-ifa/bimbingan/mahasiswa", label: t("Lihat Semua") }}
            >
              {summary.progress.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-400">
                  {t("Belum ada data progress.")}
                </p>
              ) : (
                <div className="flex min-w-0 flex-col gap-4">
                  {summary.progress.map((item) => (
                    <div key={item.studentId} className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                        {item.studentName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-gray-400">
                        {item.phase || t("Belum ada dokumen")} ·{" "}
                        {t("{count}x bimbingan", { count: item.bimbinganCount })}
                      </p>
                      <StudentProgressBar
                        percent={item.percent}
                        sessions={item.bimbinganCount}
                        className="mt-1.5 h-2 w-full"
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardShell>

            <CardShell
              title={t("Aktivitas Terbaru")}
              icon={Clock}
              action={{ href: "/admin-ifa/bimbingan/aktivitas", label: t("Lihat Semua") }}
            >
              {summary.recentActivity.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-400">
                  {t("Belum ada aktivitas.")}
                </p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {summary.recentActivity.map((item, index) => {
                    const activityIcon = ACTIVITY_ICON[item.type] ?? ACTIVITY_ICON.progress;
                    const ActivityIcon = activityIcon.icon;
                    return (
                      <li
                        key={`${item.studentName}-${item.at}-${index}`}
                        className="flex items-start gap-3"
                      >
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-white/5">
                          <ActivityIcon
                            className={`h-4 w-4 ${activityIcon.className}`}
                            strokeWidth={2}
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                            {item.studentName}
                          </p>
                          <p className="truncate text-xs text-gray-500">
                            {translateActivityMessage(t, item.message)}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs text-gray-400">
                          {timeAgo(t, item.at)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardShell>
          </div>

          <CardShell
            title={t("Mahasiswa Perlu Perhatian")}
            icon={AlertTriangle}
            iconClassName="text-error-500"
            action={{ href: "/admin-ifa/bimbingan/mahasiswa", label: t("Lihat Semua") }}
          >
            {summary.followUp.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-400">
                {t("Semua mahasiswa aktif bimbingan.")}
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
                {summary.followUp.map((item) => (
                  <li
                    key={item.studentId}
                    className="flex items-start justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-800 dark:text-white/90">
                        {item.studentName}
                      </p>
                      <p className="truncate text-xs text-gray-500">{item.note}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${FOLLOWUP_BADGE[item.status] ?? ""}`}
                    >
                      {t(item.status)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardShell>
        </div>
      )}

      {tab === "import" && <ImportStudentsCard />}

      {tab === "data" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <CardShell
            title={t("Link Terbaru")}
            icon={FileText}
            action={{ href: "/admin-ifa/bimbingan/mahasiswa", label: t("Lihat Semua") }}
          >
            {summary.recentDocuments.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-400">
                {t("Belum ada link dokumen.")}
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
                {summary.recentDocuments.map((document, index) => (
                  <li key={`${document.studentName}-${document.date}-${index}`} className="py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                          {document.studentName}
                        </p>
                        <p className="truncate text-xs text-gray-500">
                          {t(document.category)}
                          {document.title ? ` - ${document.title}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-gray-400">
                        {formatDate(locale, document.date)}
                      </span>
                    </div>
                    <a
                      href={document.driveLink}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-xs font-medium text-brand-500 hover:underline"
                    >
                      {t("Buka Drive →")}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </CardShell>

          <CardShell
            title={t("Dokumen BAP")}
            icon={FileCheck2}
            action={{ href: "/admin-ifa/bimbingan/dokumen-bap", label: t("Lihat Semua") }}
          >
            {plagiarismChecks.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-400">
                {t("Belum ada dokumen BAP.")}
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
                {plagiarismChecks.slice(0, PREVIEW_LIMIT).map((item) => (
                  <li key={item.id} className="py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                          {item.thesisStudent.name || item.thesisStudent.nim}{" "}
                          <span className="font-normal text-gray-500">
                            ({item.thesisStudent.nim})
                          </span>
                        </p>
                        <p className="truncate text-xs text-gray-500">
                          {t("Sidang akhir {date}", { date: formatDate(locale, item.examDate) })}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${PLAGIARISM_STATUS_BADGE[item.status] ?? ""}`}
                      >
                        {t(item.status)}
                      </span>
                    </div>
                    <a
                      href={`/api/admin/plagiarism-checks/${item.id}/file`}
                      className="mt-1 inline-block text-xs font-medium text-brand-500 hover:underline"
                    >
                      {t("Unduh BAP →")}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </CardShell>
        </div>
      )}

      <AddExtraStudentDialog
        open={extraOpen}
        items={weekSchedule}
        todayKey={todayKey}
        onClose={() => setExtraOpen(false)}
        onAdded={(notice) => {
          setExtraNotice(notice);
          setExtraOpen(false);
          router.refresh();
        }}
      />

      <dialog
        ref={cancelDialogRef}
        aria-labelledby="cancel-booking-title"
        onClose={closeCancel}
        onCancel={(event) => {
          if (cancelling) event.preventDefault();
        }}
        className="m-auto w-full max-w-md rounded-2xl border border-gray-200 bg-white p-0 text-left shadow-xl backdrop:bg-gray-900/50 backdrop:backdrop-blur-sm dark:border-gray-800 dark:bg-gray-900"
      >
        {cancelTarget && (
          <div className="p-6">
            <h2
              id="cancel-booking-title"
              className="text-base font-semibold text-gray-800 dark:text-white/90"
            >
              {t("Batalkan bimbingan {name}?", { name: cancelTarget.studentName })}
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {formatDate(locale, cancelTarget.date)} · {cancelTarget.startTime} -{" "}
              {cancelTarget.endTime}
            </p>
            <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
              {t(
                "Sesi ini tidak akan dihitung sebagai bimbingan untuk mahasiswa. Riwayat yang sudah diisi tetap tersimpan, dan tanggal ini tidak bisa dipesan ulang oleh mahasiswa.",
              )}
            </p>
            <label
              htmlFor="cancel-booking-reason"
              className="mt-4 block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              {t("Alasan (opsional, terlihat oleh mahasiswa)")}
            </label>
            <textarea
              id="cancel-booking-reason"
              rows={2}
              maxLength={200}
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder={t("Contoh: tidak bisa hadir karena sakit")}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 dark:border-gray-700 dark:text-white/90"
            />
            {cancelError && (
              <p className="mt-2 text-sm text-error-600 dark:text-error-400" role="alert">
                {cancelError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeCancel}
                disabled={cancelling}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-50 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/5"
              >
                {t("Kembali")}
              </button>
              <button
                type="button"
                onClick={confirmCancel}
                disabled={cancelling}
                className="rounded-lg bg-error-500 px-4 py-2 text-sm font-medium text-white hover:bg-error-600 disabled:opacity-50"
              >
                {cancelling ? t("Membatalkan…") : t("Ya, batalkan")}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
