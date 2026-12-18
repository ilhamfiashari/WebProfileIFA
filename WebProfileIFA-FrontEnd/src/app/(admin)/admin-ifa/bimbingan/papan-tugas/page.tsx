import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { getAdminToken } from "@/lib/adminAuth";
import type { AdminKanbanOverviewResponse, KanbanBoardResponse } from "@/lib/thesis-kanban-types";
import type { DriveStep } from "driver.js";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminPageTour } from "../../_shared/AdminPageTour";
import { AdminKanbanMonitor } from "./AdminKanbanMonitor";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

async function fetchOverview(token: string): Promise<AdminKanbanOverviewResponse | null> {
  try {
    const res = await fetch(`${API_URL}/thesis-kanban/admin/overview`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as AdminKanbanOverviewResponse;
  } catch (error) {
    console.error("Failed to load admin kanban overview:", error);
    return null;
  }
}

async function fetchStudentBoard(
  token: string,
  studentId: string,
): Promise<KanbanBoardResponse | null> {
  try {
    const res = await fetch(
      `${API_URL}/thesis-kanban/admin/students/${encodeURIComponent(studentId)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      },
    );
    if (!res.ok) return null;
    return (await res.json()) as KanbanBoardResponse;
  } catch (error) {
    console.error("Failed to load student kanban board:", error);
    return null;
  }
}

export default async function AdminBimbinganPapanTugasPage({
  searchParams,
}: {
  searchParams: Promise<{ student?: string }>;
}) {
  const { t } = await getT();
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");

  const overview = await fetchOverview(token);
  if (!overview) {
    return (
      <div className="flex flex-col gap-4">
        <AdminPageHeader
          title={t("Papan Tugas & Aktivitas Mahasiswa")}
          description={t(
            "Pantau seluruh aktivitas dan progres tugas bergaya Trello dari tiap mahasiswa bimbingan.",
          )}
        />
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t("Data papan tugas bimbingan tidak dapat dimuat saat ini.")}
        </p>
      </div>
    );
  }

  const { student: studentParam } = await searchParams;
  const targetStudentId =
    studentParam && overview.students.some((s) => s.studentId === studentParam)
      ? studentParam
      : (overview.students[0]?.studentId ?? null);

  const initialStudentBoard = targetStudentId
    ? await fetchStudentBoard(token, targetStudentId)
    : null;

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=admin-kanban-kpi]",
      popover: {
        title: t("Ringkasan aktivitas bimbingan"),
        description: t(
          "Lihat jumlah mahasiswa aktif di papan tugas, total kartu, tugas yang menunggu review dosen, terlambat, dan aktivitas hari ini.",
        ),
      },
    },
    {
      element: "[data-tour=admin-kanban-tabs]",
      popover: {
        title: t("Papan per mahasiswa & log global"),
        description: t(
          "Beralih antara inspeksi papan Trello tiap mahasiswa atau feed kronologis seluruh aktivitas mahasiswa bimbingan.",
        ),
      },
    },
    {
      element: "[data-tour=admin-kanban-students]",
      popover: {
        title: t("Daftar mahasiswa bimbingan"),
        description: t(
          "Cari atau filter mahasiswa yang memiliki kartu siap review atau terlambat, lalu klik untuk membuka papan tugasnya.",
        ),
      },
    },
    {
      element: "[data-tour=kanban-columns]",
      popover: {
        title: t("Pantau, review & beri tugas"),
        description: t(
          "Geser kartu, buka detail untuk memberi catatan review (Perlu Revisi / Setujui Selesai), atau tambahkan kartu tugas baru langsung ke papan mahasiswa.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title={t("Papan Tugas & Aktivitas Mahasiswa")}
        description={t(
          "Pantau seluruh aktivitas drag-and-drop tugas, berikan catatan review, atau tambahkan tugas langsung ke papan tiap mahasiswa bimbingan.",
        )}
      />
      <AdminPageTour pageKey="admin-papan-tugas" steps={tourSteps} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin-ifa/bimbingan"
          className="text-sm font-medium text-brand-500 hover:text-brand-600"
        >
          {t("← Kembali ke Bimbingan")}
        </Link>
      </div>

      <AdminKanbanMonitor
        initialOverview={overview}
        initialStudentId={targetStudentId}
        initialStudentBoard={initialStudentBoard}
      />
    </div>
  );
}
