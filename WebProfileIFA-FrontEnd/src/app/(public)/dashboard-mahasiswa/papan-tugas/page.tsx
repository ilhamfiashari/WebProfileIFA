import { StudentPageHeader } from "@/app/(public)/dashboard-mahasiswa/_components/StudentPageHeader";
import { ThesisKanbanBoard } from "@/components/thesis-kanban/ThesisKanbanBoard";
import { getT } from "@/i18n/server";
import { serviceFetch } from "@/lib/serviceFetch";
import type { KanbanBoardResponse } from "@/lib/thesis-kanban-types";
import { getCurrentUser } from "@/lib/userSession";
import type { DriveStep } from "driver.js";
import { AlertCircle, ArrowLeft, Info } from "lucide-react";
import Link from "next/link";
import { PageTour } from "../_components/PageTour";

const API_URL = process.env.API_URL || "http://localhost:3000/api";

async function fetchMyKanbanBoard(
  email: string,
): Promise<{ board: KanbanBoardResponse | null; errorMessage: string | null }> {
  try {
    const res = await serviceFetch(email, `${API_URL}/thesis-kanban/me`, {
      cache: "no-store",
    });
    if (!res.ok) {
      let message = "Papan tugas belum dapat dimuat.";
      try {
        const data = (await res.json()) as { message?: string };
        if (typeof data.message === "string" && data.message.trim()) {
          message = data.message;
        }
      } catch {
        // ignore JSON parse error
      }
      return { board: null, errorMessage: message };
    }
    const board = (await res.json()) as KanbanBoardResponse;
    return { board, errorMessage: null };
  } catch (error) {
    console.error("Failed to fetch student kanban board:", error);
    return {
      board: null,
      errorMessage: "Server tidak dapat dihubungi saat memuat papan tugas.",
    };
  }
}

export default async function PapanTugasMahasiswaPage() {
  const { t } = await getT();
  const user = await getCurrentUser();
  if (!user) return null;

  const { board, errorMessage } = await fetchMyKanbanBoard(user.email);

  const tourSteps: DriveStep[] = [
    {
      element: "[data-tour=kanban-kpi]",
      popover: {
        title: t("Ringkasan progres tugas"),
        description: t(
          "Pantau persentase penyelesaian, jumlah tugas yang sedang dikerjakan, siap direview dosen, hingga kartu yang melewati tenggat waktu.",
        ),
      },
    },
    {
      element: "[data-tour=kanban-toolbar]",
      popover: {
        title: t("Header papan & kolaborasi"),
        description: t(
          "Lihat skema bimbingan, filter kartu berdasarkan prioritas/bab, dan khusus mahasiswa Capstone dapat mengundang rekan satu tim untuk bekerja di papan yang sama.",
        ),
      },
    },
    {
      element: "[data-tour=kanban-create]",
      popover: {
        title: t("Buat kartu tugas baru"),
        description: t(
          "Klik untuk membuka popup tambah kartu lengkap: isi judul, deskripsi, Bab/tahap, tenggat, label warna, penanggung jawab, serta lampiran link atau dokumen dari Riwayat.",
        ),
      },
    },
    {
      element: "[data-tour=kanban-columns]",
      popover: {
        title: t("Papan drag-and-drop bergaya Trello"),
        description: t(
          "Seret kartu antar kolom (Rencana → Sedang Dikerjakan → Siap Review Dosen → Revisi → Selesai). Klik kartu mana saja untuk membuka detail 2 kolom berisi checklist, lampiran, dan komentar bersama dosen.",
        ),
      },
    },
    {
      element: "[data-tour=kanban-activity-btn]",
      popover: {
        title: t("Riwayat aktivitas papan"),
        description: t(
          "Semua perubahan kartu, perpindahan kolom, checklist, dan catatan terekam otomatis di sini dan dapat dipantau langsung oleh dosen pembimbing.",
        ),
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <StudentPageHeader title={t("Papan Tugas")} />
      {board && <PageTour pageKey="papan-tugas" steps={tourSteps} />}

      {!board ? (
        <div className="flex flex-col items-start gap-4 rounded-2xl border border-border bg-background p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              <AlertCircle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                {t("Papan Tugas Belum Tersedia")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {errorMessage
                  ? t(errorMessage)
                  : t("Akun Anda belum terhubung dengan data mahasiswa bimbingan aktif.")}
              </p>
            </div>
          </div>
          <Link
            href="/dashboard-mahasiswa"
            className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("Kembali ke Dashboard")}
          </Link>
        </div>
      ) : (
        <>
          <div className="flex items-start gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/60 px-4 py-3 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <p className="leading-relaxed">
              {t(
                "Seret dan lepaskan (drag-and-drop) kartu tugas antar kolom untuk memperbarui progres skripsi Anda. Setiap perpindahan kolom, checklist, dan catatan terekam otomatis sehingga dosen pembimbing dapat memantau perkembangan secara real-time.",
              )}
            </p>
          </div>

          <ThesisKanbanBoard mode="student" apiBase="/api/thesis-kanban" initialBoard={board} />
        </>
      )}
    </div>
  );
}
