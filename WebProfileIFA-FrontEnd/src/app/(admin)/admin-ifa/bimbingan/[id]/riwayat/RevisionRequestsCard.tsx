"use client";

import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import type { AdminRevisionRequest } from "@/lib/adminApi";
import { useRouter } from "next/navigation";
import { useState } from "react";

const dayLabel = (locale: Locale, value: string) =>
  new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));

const STATUS_COLOR: Record<string, "warning" | "success" | "error" | "light"> = {
  Menunggu: "warning",
  Disetujui: "success",
  Ditolak: "error",
  Dibatalkan: "light",
};

function Change({
  label,
  before,
  after,
}: {
  label: string;
  before: string | null;
  after: string;
}) {
  const t = useT();
  const locale = useLocale();
  return (
    <div className="rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-700">
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className="mt-1 break-words text-gray-500 line-through decoration-gray-300">
        {before || t("(kosong)")}
      </p>
      <p className="mt-1 break-words font-medium text-gray-800 dark:text-white/90">
        {after || t("(dikosongkan)")}
      </p>
    </div>
  );
}

export function RevisionRequestsCard({
  studentName,
  requests,
}: {
  studentName: string;
  requests: AdminRevisionRequest[];
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});

  if (requests.length === 0) return null;

  const decide = async (request: AdminRevisionRequest, decision: "Disetujui" | "Ditolak") => {
    const approve = decision === "Disetujui";
    if (
      !window.confirm(
        approve
          ? t(
              'Setujui revisi {studentName} untuk bimbingan {v}?\n\nPerubahan langsung diterapkan ke riwayat dan status riwayat kembali ke "Menunggu" supaya kamu tinjau ulang.',
              { studentName, v: dayLabel(locale, request.progress.date) },
            )
          : t("Tolak revisi {studentName} untuk bimbingan {v}? Riwayat tetap seperti semula.", {
              studentName,
              v: dayLabel(locale, request.progress.date),
            }),
      )
    ) {
      return;
    }
    setBusyId(request.id);
    setError("");
    try {
      const response = await fetch(
        `/api/admin/thesis-students/revisions/${encodeURIComponent(request.id)}/decide`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision, dosenNotes: notes[request.id] ?? "" }),
        },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal memproses permintaan revisi."));
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal memproses permintaan revisi."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
        {t("Permintaan revisi")}
      </h2>
      <p className="mt-1 text-sm text-gray-500">
        {t(
          "Mahasiswa meminta perubahan pada riwayat yang sudah kamu tinjau. Tidak ada yang berubah sebelum kamu menyetujuinya.",
        )}
      </p>
      {error && <p className="mt-3 text-sm text-error-600">{error}</p>}

      <ul className="mt-4 flex flex-col gap-4">
        {requests.map((request) => (
          <li
            key={request.id}
            className="rounded-xl border border-gray-200 p-4 dark:border-gray-700"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {t("Bimbingan {date}", { date: dayLabel(locale, request.progress.date) })}
              </p>
              <Badge size="sm" color={STATUS_COLOR[request.status] ?? "light"}>
                {t(request.status)}
              </Badge>
            </div>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
              <span className="font-medium">{t("Alasan:")}</span> {request.reason}
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {request.proposedNotes !== null && (
                <Change
                  label={t("Topik / catatan")}
                  before={request.progress.notes}
                  after={request.proposedNotes}
                />
              )}
              {request.proposedDriveLink !== null && (
                <Change
                  label={t("Link Google Drive")}
                  before={request.progress.driveLink}
                  after={request.proposedDriveLink}
                />
              )}
            </div>

            {request.status === "Menunggu" ? (
              <div className="mt-3 flex flex-col gap-3">
                <input
                  type="text"
                  placeholder={t("Catatan untuk mahasiswa (opsional)")}
                  value={notes[request.id] ?? ""}
                  onChange={(e) =>
                    setNotes((current) => ({ ...current, [request.id]: e.target.value }))
                  }
                  maxLength={1000}
                  className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 dark:border-gray-700 dark:text-white/90"
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    loading={busyId === request.id}
                    onClick={() => decide(request, "Disetujui")}
                  >
                    {t("Setujui")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    loading={busyId === request.id}
                    onClick={() => decide(request, "Ditolak")}
                  >
                    {t("Tolak")}
                  </Button>
                </div>
              </div>
            ) : (
              request.dosenNotes && (
                <p className="mt-3 text-xs text-gray-500">
                  {t("Catatanmu: {note}", { note: request.dosenNotes })}
                </p>
              )
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
