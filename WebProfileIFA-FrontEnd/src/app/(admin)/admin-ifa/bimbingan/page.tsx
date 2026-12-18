import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import {
  getThesisDashboardSummary,
  listPlagiarismChecks,
  listThesisApprovalLettersForAdmin,
  listThesisLogbooksForAdmin,
  listThesisStudentRequests,
} from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import {
  AlertTriangle,
  CalendarClock,
  FileCheck2,
  FileSignature,
  FileText,
  FolderCheck,
  GraduationCap,
  KanbanSquare,
  ScrollText,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import type { DriveStep } from "driver.js";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { AdminKanbanOverviewResponse } from "@/lib/thesis-kanban-types";
import { AdminPageTour } from "../_shared/AdminPageTour";
import { BimbinganTabs } from "./BimbinganTabs";
import { ProgressStageBars } from "./ProgressStageBars";
import { groupPlagiarismChecksByStudent } from "./plagiarisme/group-plagiarism";

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone,
  urgent = false,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  hint: string;
  tone: "brand" | "blue" | "error" | "warning" | "success" | "indigo" | "fuchsia";
  /** New pengajuan waiting on the dosen — overrides `tone` with a red card
   * and a soft pulsing ring on the icon, so it stands out without being
   * obnoxious about it. */
  urgent?: boolean;
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400",
    blue: "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-400",
    error: "bg-error-50 text-error-500 dark:bg-error-500/15 dark:text-error-400",
    warning: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
    success: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
    indigo: "bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400",
    fuchsia: "bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-950 dark:text-fuchsia-400",
  } as const;

  return (
    <div
      className={`flex h-full items-start gap-4 rounded-2xl border p-5 transition ${
        urgent
          ? "border-error-200 bg-error-50 dark:border-error-500/30 dark:bg-error-500/10"
          : "border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3"
      }`}
    >
      <span
        className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
          urgent
            ? "bg-error-100 text-error-600 dark:bg-error-500/20 dark:text-error-400"
            : tones[tone]
        }`}
      >
        {urgent && (
          <span className="absolute inset-0 animate-ping rounded-xl bg-error-400/40 [animation-duration:2.2s]" />
        )}
        <Icon className="relative h-6 w-6" strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className="text-2xl font-bold text-gray-800 dark:text-white/90">{value}</p>
        <p className="wrap-break-word text-sm font-medium text-gray-700 dark:text-gray-300">
          {label}
        </p>
        <p className="wrap-break-word text-xs text-gray-400">{hint}</p>
      </div>
    </div>
  );
}

const API_URL = process.env.API_URL || "http://localhost:3000/api";

async function fetchKanbanOverviewSafe(token: string): Promise<AdminKanbanOverviewResponse | null> {
  try {
    const res = await fetch(`${API_URL}/thesis-kanban/admin/overview`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as AdminKanbanOverviewResponse;
  } catch {
    return null;
  }
}

export default async function AdminBimbinganPage({
  searchParams,
}: {
  searchParams: Promise<{ jadwal?: string }>;
}) {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const [summary, pendingRequests, plagiarismChecks, logbooks, approvalLetters, kanbanOverview] =
    await Promise.all([
      getThesisDashboardSummary(token),
      listThesisStudentRequests(token, "Pending"),
      listPlagiarismChecks(token),
      listThesisLogbooksForAdmin(token),
      listThesisApprovalLettersForAdmin(token),
      fetchKanbanOverviewSafe(token),
    ]);
  const latestPlagiarismChecks = groupPlagiarismChecksByStudent(plagiarismChecks).map(
    (group) => group.latest,
  );
  const unresolvedPlagiarismChecks = latestPlagiarismChecks.filter(
    (item) => item.status !== "Disetujui",
  );
  const pendingPlagiarismCount = unresolvedPlagiarismChecks.length;
  const pendingLogbookCount = logbooks.filter((item) => item.status === "Menunggu").length;
  const pendingApprovalLetterCount = approvalLetters.filter(
    (item) => item.status === "Menunggu",
  ).length;
  const pendingKanbanReviewCount = kanbanOverview?.totals.review ?? 0;
  const kanbanTotalCards = kanbanOverview?.totals.totalCards ?? 0;
  if (!summary) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {t("Data ringkasan bimbingan tidak dapat dimuat.")}
      </p>
    );
  }

  const { jadwal: jadwalFilter } = await searchParams;
  const todayKey = new Date().toISOString().slice(0, 10);
  // The old "?jadwal=hari-ini" link still opens on today's tab.
  const initialDay = jadwalFilter === "hari-ini" ? todayKey : "all";
  const weekSchedule = summary.weekSchedule;

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=bimbingan-aksi]",
      popover: {
        title: t("Aksi cepat"),
        description: t("Atur jadwal bimbingan atau langsung kelola daftar mahasiswa dari sini."),
      },
    },
    {
      element: "[data-tour=bimbingan-stat-cards]",
      popover: {
        title: t("Ringkasan dan navigasi"),
        description: t(
          "Setiap kartu di sini sekaligus pintasan — klik untuk langsung masuk ke permintaan pendaftaran, logbook, surat persetujuan, dokumen BAP, atau cek plagiarisme yang perlu ditindaklanjuti.",
        ),
      },
    },
    {
      element: "[data-tour=bimbingan-tabs]",
      popover: {
        title: t("Detail bimbingan"),
        description: t(
          "Jadwal minggu ini, progress tiap tahap, dan daftar mahasiswa bimbingan ada di tab-tab ini.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title={<>{t("Bimbingan Tugas Akhir")}</>}
        description={
          <>{t("Ringkasan progress mahasiswa, jadwal bimbingan, dan aktivitas terbaru.")}</>
        }
      />
      <AdminPageTour pageKey="admin-bimbingan" steps={tourSteps} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        <div className="flex flex-wrap items-center gap-2" data-tour="bimbingan-aksi">
          <Link
            href="/admin-ifa/bimbingan/papan-tugas"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-medium text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300 dark:hover:bg-brand-500/25"
          >
            <KanbanSquare className="h-4 w-4" />
            {t("Papan Tugas & Aktivitas")}
          </Link>
          <Link
            href="/admin-ifa/schedule"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
          >
            {t("Atur jadwal bimbingan")}
          </Link>
          <Link
            href="/admin-ifa/bimbingan/mahasiswa"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600"
          >
            {t("Kelola mahasiswa")}
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-tour="bimbingan-stat-cards">
        <StatCard
          icon={Users}
          label={t("Total Mahasiswa")}
          value={summary.totalStudents}
          hint={t("mahasiswa bimbingan")}
          tone="brand"
        />
        <StatCard
          icon={CalendarClock}
          label={t("Jadwal Minggu Ini")}
          value={summary.weekScheduleCount}
          hint={t("sesi bimbingan")}
          tone="blue"
        />
        <StatCard
          icon={AlertTriangle}
          label={t("Perlu Follow-up")}
          value={summary.followUpCount}
          hint={t("mahasiswa")}
          tone="error"
        />
        <StatCard
          icon={FileText}
          label={t("Dokumen Baru")}
          value={summary.newDocumentsCount}
          hint={t("dalam 7 hari terakhir")}
          tone="warning"
        />
        <StatCard
          icon={ScrollText}
          label={t("Siap Seminar Proposal")}
          value={summary.readyForProposalCount}
          hint={t("mahasiswa (Bab I-III selesai)")}
          tone="indigo"
        />
        <StatCard
          icon={GraduationCap}
          label={t("Siap Sidang Akhir")}
          value={summary.readyForDefenseCount}
          hint={t("mahasiswa (Bab I-V selesai)")}
          tone="fuchsia"
        />
        <Link href="/admin-ifa/bimbingan/permintaan" className="block">
          <StatCard
            icon={UserPlus}
            label={t("Permintaan Pendaftaran")}
            value={pendingRequests.length}
            hint={t("menunggu persetujuan")}
            tone="warning"
            urgent={pendingRequests.length > 0}
          />
        </Link>
        <Link href="/admin-ifa/bimbingan/logbook" className="block">
          <StatCard
            icon={FileCheck2}
            label={t("Rekap & Validasi Logbook")}
            value={pendingLogbookCount}
            hint={t("menunggu validasi kartu kendali")}
            tone="indigo"
            urgent={pendingLogbookCount > 0}
          />
        </Link>
        <Link href="/admin-ifa/bimbingan/persetujuan" className="block">
          <StatCard
            icon={FileSignature}
            label={t("Validasi Surat Persetujuan")}
            value={pendingApprovalLetterCount}
            hint={t("menunggu validasi dosen")}
            tone="indigo"
            urgent={pendingApprovalLetterCount > 0}
          />
        </Link>
        <Link href="/admin-ifa/bimbingan/dokumen-bap" className="block">
          <StatCard
            icon={FolderCheck}
            label={t("Dokumen BAP")}
            value={latestPlagiarismChecks.length}
            hint={t("dokumen terkumpul")}
            tone="success"
          />
        </Link>
        <Link href="/admin-ifa/bimbingan/plagiarisme" className="block">
          <StatCard
            icon={ShieldCheck}
            label={t("Cek Plagiarisme")}
            value={pendingPlagiarismCount}
            hint={t("belum disetujui")}
            tone="warning"
            urgent={pendingPlagiarismCount > 0}
          />
        </Link>
        <Link href="/admin-ifa/bimbingan/papan-tugas" className="block">
          <StatCard
            icon={KanbanSquare}
            label={t("Papan Tugas & Aktivitas")}
            value={pendingKanbanReviewCount > 0 ? pendingKanbanReviewCount : kanbanTotalCards}
            hint={
              pendingKanbanReviewCount > 0
                ? t("kartu menunggu review dosen")
                : t("total kartu tugas aktif")
            }
            tone="blue"
            urgent={pendingKanbanReviewCount > 0}
          />
        </Link>
      </div>

      <div data-tour="bimbingan-tabs">
        <BimbinganTabs
          summary={summary}
          plagiarismChecks={latestPlagiarismChecks}
          weekSchedule={weekSchedule}
          initialDay={initialDay}
          todayKey={todayKey}
          progressStageBars={<ProgressStageBars data={summary.progressByStage} />}
        />
      </div>
    </div>
  );
}
