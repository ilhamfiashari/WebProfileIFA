"use client";

import { ThesisKanbanBoard } from "@/components/thesis-kanban/ThesisKanbanBoard";
import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import {
  type AdminKanbanOverviewResponse,
  type AdminKanbanStudentSummary,
  KANBAN_COLUMNS,
  type KanbanActivity,
  type KanbanBoardResponse,
} from "@/lib/thesis-kanban-types";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  KanbanSquare,
  Loader2,
  RefreshCw,
  Search,
  User,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

interface AdminKanbanMonitorProps {
  initialOverview: AdminKanbanOverviewResponse;
  initialStudentId: string | null;
  initialStudentBoard: KanbanBoardResponse | null;
}

function formatDateTime(value: string, locale: "id" | "en"): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatTimeAgo(
  t: (source: string, vars?: Record<string, string | number>) => string,
  value: string | null,
): string {
  if (!value) return t("Belum ada aktivitas");
  const diffMs = Date.now() - new Date(value).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60_000));
  if (minutes < 1) return t("Baru saja");
  if (minutes < 60) return t("{count} menit lalu", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("{count} jam lalu", { count: hours });
  const days = Math.floor(hours / 24);
  return t("{count} hari lalu", { count: days });
}

function columnLabel(colId: string | null, locale: "id" | "en"): string {
  const found = KANBAN_COLUMNS.find((c) => c.id === colId);
  if (!found) return colId ?? "";
  return locale === "en" ? found.labelEn : found.labelId;
}

export function AdminKanbanMonitor({
  initialOverview,
  initialStudentId,
  initialStudentBoard,
}: AdminKanbanMonitorProps) {
  const t = useT();
  const locale = useLocale();

  const [overview, setOverview] = useState<AdminKanbanOverviewResponse>(initialOverview);
  const [activeTab, setActiveTab] = useState<"boards" | "activities">("boards");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    initialStudentId ?? initialOverview.students[0]?.studentId ?? null,
  );
  const [selectedBoard, setSelectedBoard] = useState<KanbanBoardResponse | null>(
    initialStudentBoard,
  );
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [refreshingOverview, setRefreshingOverview] = useState(false);

  // Filters
  const [studentQuery, setStudentQuery] = useState("");
  const [studentFilter, setStudentFilter] = useState<"all" | "review" | "overdue" | "active">(
    "all",
  );
  const [activityQuery, setActivityQuery] = useState("");
  const [activityActorFilter, setActivityActorFilter] = useState<"all" | "student" | "admin">(
    "all",
  );

  const fetchOverview = useCallback(async () => {
    setRefreshingOverview(true);
    try {
      const res = await fetch("/api/admin/thesis-kanban/overview", { cache: "no-store" });
      if (res.ok) {
        const next = (await res.json()) as AdminKanbanOverviewResponse;
        setOverview(next);
      }
    } catch {
      // ignore network error on background refresh
    } finally {
      setRefreshingOverview(false);
    }
  }, []);

  const loadStudentBoard = useCallback(
    async (studentId: string) => {
      setSelectedStudentId(studentId);
      setLoadingBoard(true);
      setBoardError(null);
      try {
        const res = await fetch(
          `/api/admin/thesis-kanban/students/${encodeURIComponent(studentId)}`,
          { cache: "no-store" },
        );
        if (!res.ok) {
          throw new Error(t("Gagal memuat papan tugas mahasiswa."));
        }
        const data = (await res.json()) as KanbanBoardResponse;
        setSelectedBoard(data);
      } catch (err) {
        setBoardError(
          err instanceof Error ? err.message : t("Gagal memuat papan tugas mahasiswa."),
        );
      } finally {
        setLoadingBoard(false);
      }
    },
    [t],
  );

  // Auto-load first student's board if none preloaded server-side
  useEffect(() => {
    if (selectedStudentId && (!selectedBoard || selectedBoard.student.id !== selectedStudentId)) {
      void loadStudentBoard(selectedStudentId);
    }
  }, [selectedStudentId, selectedBoard, loadStudentBoard]);

  const handleBoardUpdated = useCallback(
    (updated: KanbanBoardResponse) => {
      setSelectedBoard(updated);
      void fetchOverview();
    },
    [fetchOverview],
  );

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return overview.students.filter((s: AdminKanbanStudentSummary) => {
      if (studentFilter === "review" && s.byColumn.review === 0) return false;
      if (studentFilter === "overdue" && s.overdueCount === 0) return false;
      if (studentFilter === "active" && s.total === 0) return false;
      if (q) {
        const matchName = s.name.toLowerCase().includes(q);
        const matchNim = s.nim.toLowerCase().includes(q);
        const matchTitle = (s.thesisTitle ?? "").toLowerCase().includes(q);
        if (!matchName && !matchNim && !matchTitle) return false;
      }
      return true;
    });
  }, [overview.students, studentQuery, studentFilter]);

  const filteredActivities = useMemo(() => {
    const q = activityQuery.trim().toLowerCase();
    return overview.recentActivities.filter((act: KanbanActivity) => {
      if (activityActorFilter !== "all" && act.actorRole !== activityActorFilter) return false;
      if (q) {
        const hay = [
          act.studentName ?? "",
          act.studentNim ?? "",
          act.actorName,
          act.cardTitle,
          act.detail ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [overview.recentActivities, activityQuery, activityActorFilter]);

  return (
    <div className="flex flex-col gap-6">
      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" data-tour="admin-kanban-kpi">
        <div className="flex items-start gap-3.5 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400">
            <Users className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl font-bold text-gray-900 dark:text-white/95">
              {overview.totals.activeStudents}
              <span className="text-sm font-normal text-gray-400">/{overview.totals.students}</span>
            </p>
            <p className="text-xs font-medium text-gray-600 dark:text-gray-300">
              {t("Mahasiswa Aktif di Papan")}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3.5 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
            <KanbanSquare className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl font-bold text-gray-900 dark:text-white/95">
              {overview.totals.totalCards}
            </p>
            <p className="text-xs font-medium text-gray-600 dark:text-gray-300">
              {t("Total Kartu Tugas")}
            </p>
          </div>
        </div>

        <div
          className={`flex items-start gap-3.5 rounded-2xl border p-4 ${
            overview.totals.review > 0
              ? "border-violet-200 bg-violet-50/60 dark:border-violet-800/50 dark:bg-violet-950/20"
              : "border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3"
          }`}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl font-bold text-gray-900 dark:text-white/95">
              {overview.totals.review}
            </p>
            <p className="text-xs font-medium text-gray-600 dark:text-gray-300">
              {t("Menunggu Review Dosen")}
            </p>
          </div>
        </div>

        <div
          className={`flex items-start gap-3.5 rounded-2xl border p-4 ${
            overview.totals.overdue > 0
              ? "border-error-200 bg-error-50/70 dark:border-error-500/30 dark:bg-error-500/10"
              : "border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3"
          }`}
        >
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              overview.totals.overdue > 0
                ? "bg-error-100 text-error-600 dark:bg-error-500/20 dark:text-error-400"
                : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl font-bold text-gray-900 dark:text-white/95">
              {overview.totals.overdue}
            </p>
            <p className="text-xs font-medium text-gray-600 dark:text-gray-300">
              {t("Tugas Melewati Tenggat")}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3.5 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Activity className="h-5 w-5" />
          </span>
          <div>
            <p className="text-2xl font-bold text-gray-900 dark:text-white/95">
              {overview.totals.todayActivities}
            </p>
            <p className="text-xs font-medium text-gray-600 dark:text-gray-300">
              {t("Aktivitas Hari Ini")}
            </p>
          </div>
        </div>
      </div>

      {/* Mode Tabs + Refresh */}
      <div
        className="flex flex-wrap items-center justify-between gap-3"
        data-tour="admin-kanban-tabs"
      >
        <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1 dark:border-gray-800 dark:bg-white/3">
          <button
            type="button"
            onClick={() => setActiveTab("boards")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === "boards"
                ? "bg-brand-500 text-white shadow-xs"
                : "text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
            }`}
          >
            <KanbanSquare className="h-4 w-4" />
            {t("Papan Tugas per Mahasiswa")}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("activities")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === "activities"
                ? "bg-brand-500 text-white shadow-xs"
                : "text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
            }`}
          >
            <Activity className="h-4 w-4" />
            {t("Log Aktivitas Global")} ({overview.recentActivities.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            void fetchOverview();
            if (selectedStudentId) void loadStudentBoard(selectedStudentId);
          }}
          disabled={refreshingOverview}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-800 dark:bg-white/3 dark:text-gray-200 dark:hover:bg-white/5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshingOverview ? "animate-spin" : ""}`} />
          {t("Segarkan Data")}
        </button>
      </div>

      {/* TAB 1: Per-Student Selector + Live Kanban Inspector */}
      {activeTab === "boards" ? (
        <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
          {/* Student List Panel */}
          <div
            data-tour="admin-kanban-students"
            className="flex flex-col rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3 xl:max-h-[820px]"
          >
            <div className="space-y-2.5 border-b border-gray-200 p-4 dark:border-gray-800">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder={t("Cari nama, NIM, judul TA...")}
                  className="w-full rounded-xl border border-gray-200 bg-transparent py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-500 dark:border-gray-700"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", t("Semua")],
                    ["review", t("Perlu Review")],
                    ["overdue", t("Terlambat")],
                    ["active", t("Punya Tugas")],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStudentFilter(key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      studentFilter === key
                        ? "bg-brand-500 text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 divide-y divide-gray-100 overflow-y-auto p-2 dark:divide-gray-800">
              {filteredStudents.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-gray-500 dark:text-gray-400">
                  {t("Tidak ada mahasiswa yang cocok dengan filter.")}
                </p>
              ) : (
                filteredStudents.map((student) => {
                  const isSelected = student.studentId === selectedStudentId;
                  return (
                    <button
                      key={student.studentId}
                      type="button"
                      onClick={() => void loadStudentBoard(student.studentId)}
                      className={`mb-1 flex w-full flex-col gap-2 rounded-xl p-3 text-left transition ${
                        isSelected
                          ? "bg-brand-50 ring-1 ring-brand-300 dark:bg-brand-500/15 dark:ring-brand-500/40"
                          : "hover:bg-gray-50 dark:hover:bg-white/5"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-900 dark:text-white/95">
                            {student.name}
                          </p>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400">
                            {student.nim} · {student.scheme}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          {student.donePercent}%
                        </span>
                      </div>

                      {/* Mini Progress Bar */}
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${student.donePercent}%` }}
                        />
                      </div>

                      {/* Quick Counts */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-medium">
                        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                          {student.total} {t("tugas")}
                        </span>
                        {(student.teamMemberCount ?? 1) > 1 && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-indigo-100 px-1.5 py-0.5 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                            <Users className="h-2.5 w-2.5" />
                            {t("Tim")} {student.teamMemberCount}
                          </span>
                        )}
                        {student.byColumn.review > 0 && (
                          <span className="rounded bg-violet-100 px-1.5 py-0.5 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                            {student.byColumn.review} {t("review")}
                          </span>
                        )}
                        {student.overdueCount > 0 && (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                            {student.overdueCount} {t("terlambat")}
                          </span>
                        )}
                      </div>

                      {/* Last Activity Preview */}
                      <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-gray-400">
                        <span className="truncate">
                          {student.lastActivityDetail || t("Belum ada aktivitas papan")}
                        </span>
                        <span className="shrink-0 text-[10px]">
                          {formatTimeAgo(t, student.lastActivityAt)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Pane: Selected Student's Live Kanban Board */}
          <div className="min-w-0 space-y-4">
            {loadingBoard && !selectedBoard ? (
              <div className="flex min-h-[360px] items-center justify-center rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
                <span className="inline-flex items-center gap-2 text-sm text-gray-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("Memuat papan tugas mahasiswa...")}
                </span>
              </div>
            ) : boardError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
                {boardError}
              </div>
            ) : !selectedBoard ? (
              <div className="flex min-h-[360px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-white/3">
                <KanbanSquare className="h-8 w-8 text-gray-400" />
                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                  {t("Pilih mahasiswa di sebelah kiri untuk memantau papan tugasnya.")}
                </p>
              </div>
            ) : (
              <>
                {/* Selected Student Header Banner */}
                <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-lg font-bold text-gray-900 dark:text-white/95">
                        {selectedBoard.student.name || selectedBoard.student.nim}
                      </h2>
                      <span className="rounded-lg bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                        {selectedBoard.student.nim}
                      </span>
                      {selectedBoard.student.scheme && (
                        <span className="rounded-lg bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                          {selectedBoard.student.scheme}
                        </span>
                      )}
                      {loadingBoard && <Loader2 className="h-4 w-4 animate-spin text-brand-500" />}
                    </div>
                    {selectedBoard.student.thesisTitle && (
                      <p className="mt-1 line-clamp-2 text-xs text-gray-500 dark:text-gray-400">
                        {selectedBoard.student.thesisTitle}
                      </p>
                    )}
                  </div>

                  <Link
                    href={`/admin-ifa/bimbingan/${encodeURIComponent(selectedBoard.student.id)}/riwayat`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-gray-200 px-3.5 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-white/5"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {t("Riwayat Bimbingan")}
                  </Link>
                </div>

                <ThesisKanbanBoard
                  mode="admin"
                  apiBase={`/api/admin/thesis-kanban/students/${encodeURIComponent(selectedBoard.student.id)}`}
                  initialBoard={selectedBoard}
                  onBoardUpdated={handleBoardUpdated}
                />
              </>
            )}
          </div>
        </div>
      ) : (
        /* TAB 2: Global Chronological Student Activity Feed */
        <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
          <div className="flex flex-col gap-3 border-b border-gray-200 p-4 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={activityQuery}
                onChange={(e) => setActivityQuery(e.target.value)}
                placeholder={t("Cari nama mahasiswa, kartu tugas, aktivitas...")}
                className="w-full rounded-xl border border-gray-200 bg-transparent py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-500 dark:border-gray-700"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  ["all", t("Semua Aktor")],
                  ["student", t("Mahasiswa")],
                  ["admin", t("Dosen Pembimbing")],
                ] as const
              ).map(([role, label]) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setActivityActorFilter(role)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    activityActorFilter === role
                      ? "bg-brand-500 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {filteredActivities.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                <CheckCircle2 className="h-8 w-8 text-gray-300 dark:text-gray-600" />
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {t("Belum ada log aktivitas tugas yang cocok.")}
                </p>
              </div>
            ) : (
              filteredActivities.map((act) => (
                <div
                  key={act.id}
                  className="flex flex-col gap-2 px-5 py-4 transition hover:bg-gray-50/70 dark:hover:bg-white/2 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${
                          act.actorRole === "admin"
                            ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                            : "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                        }`}
                      >
                        {act.actorRole === "admin" ? (
                          <GraduationCap className="h-3 w-3" />
                        ) : (
                          <User className="h-3 w-3" />
                        )}
                        {act.actorName}
                      </span>
                      {act.studentName && (
                        <span className="font-medium text-gray-700 dark:text-gray-300">
                          {act.studentName}
                          {act.studentNim ? ` (${act.studentNim})` : ""}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-gray-400">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(act.createdAt, locale)}
                      </span>
                    </div>

                    <p className="text-sm text-gray-800 dark:text-gray-200">
                      {act.detail || act.cardTitle}
                    </p>

                    {act.fromColumn && act.toColumn && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="rounded bg-gray-100 px-2 py-0.5 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                          {columnLabel(act.fromColumn, locale)}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-gray-400" />
                        <span className="rounded bg-brand-50 px-2 py-0.5 font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                          {columnLabel(act.toColumn, locale)}
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("boards");
                      void loadStudentBoard(act.thesisStudentId);
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-medium text-brand-600 hover:bg-brand-50 dark:border-gray-700 dark:text-brand-400 dark:hover:bg-brand-500/10 sm:self-center"
                  >
                    <KanbanSquare className="h-3.5 w-3.5" />
                    {t("Buka Papan")}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
