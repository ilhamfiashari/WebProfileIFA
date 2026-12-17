import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { getAdminToken } from "@/lib/adminAuth";
import type { AdminKanbanOverviewResponse, KanbanBoardResponse } from "@/lib/thesis-kanban-types";
import Link from "next/link";
import { redirect } from "next/navigation";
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

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title={t("Papan Tugas & Aktivitas Mahasiswa")}
        description={t(
          "Pantau seluruh aktivitas drag-and-drop tugas, berikan catatan review, atau tambahkan tugas langsung ke papan tiap mahasiswa bimbingan.",
        )}
      />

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
