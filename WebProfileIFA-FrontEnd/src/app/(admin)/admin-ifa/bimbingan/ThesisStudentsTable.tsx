"use client";

import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import { PencilIcon, TrashBinIcon } from "@/icons";
import type { AdminThesisStudentWithProgress } from "@/lib/adminApi";
import { Ban, CheckCircle2, Eye, KanbanSquare, RotateCcw, Undo2, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  type AdminSortOption,
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  useAdminTable,
} from "../_shared/AdminTableTools";
import { StudentProgressBar } from "./StudentProgressBar";

type ImportSummary = {
  created: number;
  skipped: number;
  errors: string[];
};

function formatBlockDate(locale: Parameters<typeof intlTag>[0], value: string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

const SORTS: AdminSortOption<AdminThesisStudentWithProgress>[] = [
  {
    value: "name-asc",
    label: msg("Nama A–Z"),
    compare: (a, b) => (a.name || a.nim).localeCompare(b.name || b.nim, "id"),
  },
  {
    value: "nim",
    label: "NIM",
    compare: (a, b) => a.nim.localeCompare(b.nim),
  },
  {
    value: "status",
    label: msg("Status"),
    compare: (a, b) => a.status.localeCompare(b.status, "id"),
  },
  {
    value: "attention",
    label: msg("Perlu Perhatian dulu"),
    compare: (a, b) => Number(b.needsAttention) - Number(a.needsAttention),
  },
  {
    value: "bimbingan-desc",
    label: msg("Bimbingan terbanyak"),
    compare: (a, b) => b.bimbinganCount - a.bimbinganCount,
  },
  {
    value: "bimbingan-asc",
    label: msg("Bimbingan tersedikit"),
    compare: (a, b) => a.bimbinganCount - b.bimbinganCount,
  },
  {
    value: "progress-desc",
    label: msg("Progress tertinggi"),
    compare: (a, b) => b.percent - a.percent,
  },
  {
    value: "progress-asc",
    label: msg("Progress terendah"),
    compare: (a, b) => a.percent - b.percent,
  },
];

const thesisStudentSearchText = (item: AdminThesisStudentWithProgress) =>
  [item.nim, item.name, item.email, item.thesisTitle, item.status, item.phase]
    .filter(Boolean)
    .join(" ");

function statusBadgeColor(status: string) {
  if (status === "Selesai") return "success" as const;
  if (status === "Berhenti") return "error" as const;
  return "primary" as const;
}

// Same order as the backend's STAGE_ORDER; the dashboard's stage bars link here with ?tahap=.
const STAGES = [
  "Belum Mulai Bimbingan",
  "Sedang Bimbingan",
  "Siap Seminar Proposal",
  "Siap Sidang Akhir",
] as const;

export function ThesisStudentsTable({
  items,
  initialStage,
}: {
  items: AdminThesisStudentWithProgress[];
  initialStage?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [schemeBusyId, setSchemeBusyId] = useState<string | null>(null);
  const [finishingId, setFinishingId] = useState<string | null>(null);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const [importError, setImportError] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [schemeFilter, setSchemeFilter] = useState<
    "all" | "Reguler" | "Capstone" | "Teknologi Tepat Guna"
  >("all");
  const [stageFilter, setStageFilter] = useState<string>(
    (STAGES as readonly string[]).includes(initialStage ?? "") ? (initialStage as string) : "all",
  );
  const schemeFiltered = useMemo(
    () =>
      items.filter(
        (item) =>
          (schemeFilter === "all" || (item.scheme || "Reguler") === schemeFilter) &&
          (stageFilter === "all" || item.stageLabel === stageFilter),
      ),
    [items, schemeFilter, stageFilter],
  );
  const table = useAdminTable({
    items: schemeFiltered,
    searchText: thesisStudentSearchText,
    sortOptions: SORTS,
    initialSort: "name-asc",
  });

  const handleDelete = async (item: AdminThesisStudentWithProgress) => {
    if (!window.confirm(t('Hapus data mahasiswa "{v}"?', { v: item.name || item.nim }))) return;
    setBusyId(item.id);
    try {
      const response = await fetch(`/api/admin/thesis-students/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert(t("Data gagal dihapus. Silakan coba lagi."));
    } finally {
      setBusyId(null);
    }
  };

  const handleSchemeChange = async (item: AdminThesisStudentWithProgress, scheme: string) => {
    setSchemeBusyId(item.id);
    try {
      const response = await fetch(`/api/admin/thesis-students/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scheme }),
      });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert(t("Skema gagal diubah. Silakan coba lagi."));
    } finally {
      setSchemeBusyId(null);
    }
  };

  const handleResetAnnouncement = async (item: AdminThesisStudentWithProgress) => {
    if (
      !window.confirm(
        t(
          'Reset status pengumuman untuk "{v}"? Mahasiswa ini akan diarahkan ke /announcement-web lagi saat login berikutnya.',
          { v: item.name || item.nim },
        ),
      )
    ) {
      return;
    }
    setResettingId(item.id);
    try {
      const response = await fetch(
        `/api/admin/thesis-students/${encodeURIComponent(item.id)}/reset-announcement`,
        { method: "POST" },
      );
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert(t("Reset gagal. Silakan coba lagi."));
    } finally {
      setResettingId(null);
    }
  };

  const handleUnblock = async (item: AdminThesisStudentWithProgress) => {
    if (
      !window.confirm(
        t(
          'Buka blokir pendaftaran jadwal bimbingan untuk "{v}"? Mahasiswa akan menerima email pemberitahuan dan bisa memilih jadwal lagi. Pembatalan otomatis sebelumnya tidak dihitung lagi.',
          { v: item.name || item.nim },
        ),
      )
    ) {
      return;
    }
    setUnblockingId(item.id);
    try {
      const response = await fetch(
        `/api/admin/thesis-students/${encodeURIComponent(item.id)}/bimbingan-unblock`,
        { method: "POST" },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal membuka blokir."));
      }
      router.refresh();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : t("Gagal membuka blokir."));
    } finally {
      setUnblockingId(null);
    }
  };

  // Closing a student's bimbingan locks them out of the student dashboard, so
  // both directions confirm first. The backend only allows finishing after a
  // plagiarism (Turnitin) check has been submitted.
  const handleFinish = async (
    item: AdminThesisStudentWithProgress,
    action: "complete" | "reopen",
  ) => {
    const name = item.name || item.nim;
    const message =
      action === "complete"
        ? t(
            'Tandai bimbingan "{name}" SELESAI?\n\nStatus cek plagiarisme terakhir: {status}.\nMahasiswa ini tidak akan bisa mengakses sistem bimbingan lagi. Kamu bisa membukanya kembali kapan saja.',
            { name, status: item.latestPlagiarismStatus ? t(item.latestPlagiarismStatus) : "-" },
          )
        : t('Buka kembali bimbingan "{name}"? Mahasiswa ini bisa login ke sistem bimbingan lagi.', {
            name,
          });
    if (!window.confirm(message)) return;

    setFinishingId(item.id);
    try {
      const response = await fetch(
        `/api/admin/thesis-students/${encodeURIComponent(item.id)}/${action}`,
        { method: "POST" },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal memperbarui status."));
      }
      router.refresh();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : t("Gagal memperbarui status."));
    } finally {
      setFinishingId(null);
    }
  };

  const handleImportClick = () => fileInputRef.current?.click();

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setImporting(true);
    setImportError("");
    setImportSummary(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      const response = await fetch("/api/admin/thesis-students/import", {
        method: "POST",
        body: formData,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(t(data?.message || "Import gagal."));
      }
      setImportSummary(data as ImportSummary);
      router.refresh();
    } catch (caught) {
      setImportError(caught instanceof Error ? caught.message : t("Import gagal."));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx"
        className="hidden"
        onChange={handleImportFile}
      />
      <div>
        <button
          type="button"
          onClick={() => setShowImport((value) => !value)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-500 hover:underline"
        >
          <Upload className="size-3.5" />
          {showImport ? t("Sembunyikan import Excel") : t("Import data dari Excel")}
        </button>
      </div>

      {showImport && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
          <button
            type="button"
            onClick={handleImportClick}
            disabled={importing}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
          >
            {importing ? t("Mengimpor…") : t("Pilih File Excel")}
          </button>
          <a
            href="/templates/mahasiswa-bimbingan-template.xlsx"
            download
            className="text-sm font-medium text-brand-500 hover:underline"
          >
            {t("Unduh template")}
          </a>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {t(
              "Kolom: NIM (wajib), NAMA (opsional), Email (opsional, isi supaya mahasiswa bisa daftar kuota sendiri), Judul TA (opsional)",
            )}
          </span>
        </div>
      )}

      {importError && <Alert variant="error" title={t("Import gagal")} message={importError} />}

      {importSummary && (
        <Alert
          variant={importSummary.errors.length > 0 ? "warning" : "success"}
          title={t("Import selesai")}
          message={t(
            "{created} ditambahkan, {skipped} dilewati (NIM yang sudah ada tidak ditimpa).",
            { created: importSummary.created, skipped: importSummary.skipped },
          )}
        />
      )}
      {importSummary && importSummary.errors.length > 0 && (
        <ul className="list-disc space-y-1 rounded-xl border border-warning-500/30 bg-warning-50 p-4 pl-8 text-xs text-gray-700 dark:bg-warning-500/10 dark:text-gray-300">
          {importSummary.errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
        <AdminTableToolbar
          state={table}
          sortOptions={SORTS}
          placeholder={t("Cari NIM, nama, atau judul TA...")}
          extraFilter={
            <>
              <select
                value={stageFilter}
                onChange={(event) => setStageFilter(event.target.value)}
                aria-label={t("Filter tahap")}
                className="h-10 min-w-44 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
              >
                <option value="all">{t("Semua Tahap")}</option>
                {STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {t(stage)}
                  </option>
                ))}
              </select>
              <select
                value={schemeFilter}
                onChange={(event) =>
                  setSchemeFilter(
                    event.target.value as "all" | "Reguler" | "Capstone" | "Teknologi Tepat Guna",
                  )
                }
                aria-label={t("Filter skema")}
                className="h-10 min-w-44 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
              >
                <option value="all">{t("Semua Skema")}</option>
                <option value="Reguler">{t("Reguler")}</option>
                <option value="Capstone">{t("Capstone")}</option>
                <option value="Teknologi Tepat Guna">{t("Teknologi Tepat Guna")}</option>
              </select>
            </>
          }
        />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="border-b border-gray-100 dark:border-gray-800">
              <TableRow>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Mahasiswa")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Judul TA")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Progress")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Status")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Perlu Perhatian")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                  {t("Pengumuman")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3">
                  <span className="sr-only">{t("Aksi")}</span>
                </TableCell>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
              {table.visibleItems.length === 0 && (
                <AdminTableEmptyRow colSpan={7} filtered={Boolean(table.query)} />
              )}
              {table.visibleItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="px-5 py-4">
                    <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                      {item.name || t("(nama belum diisi)")}
                    </p>
                    <p className="text-xs text-gray-500">{item.nim}</p>
                    {item.email && <p className="text-xs text-gray-400">{item.email}</p>}
                  </TableCell>
                  <TableCell className="px-5 py-4 text-sm text-gray-600 dark:text-gray-300">
                    {item.thesisTitle || "-"}
                    <select
                      key={`${item.id}-${item.scheme}`}
                      defaultValue={item.scheme || "Reguler"}
                      disabled={schemeBusyId === item.id}
                      onChange={(event) => handleSchemeChange(item, event.target.value)}
                      aria-label={t("Skema")}
                      className="mt-1 block rounded-md border border-gray-200 bg-transparent px-1.5 py-0.5 text-xs text-gray-500 disabled:opacity-50 dark:border-gray-700"
                    >
                      <option value="Reguler">{t("Reguler")}</option>
                      <option value="Capstone">{t("Capstone")}</option>
                      <option value="Teknologi Tepat Guna">{t("Teknologi Tepat Guna")}</option>
                    </select>
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    <p className="text-xs text-gray-500">
                      {item.phase || t("Belum ada dokumen")} ·{" "}
                      {t("{count}x bimbingan", { count: item.bimbinganCount })}
                    </p>
                    <p className="mt-0.5 text-[11px] text-gray-400">{t(item.stageLabel)}</p>
                    <StudentProgressBar
                      percent={item.percent}
                      sessions={item.bimbinganCount}
                      className="mt-1.5 h-1.5 w-32"
                    />
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    <Badge size="sm" color={statusBadgeColor(item.status)}>
                      {t(item.status)}
                    </Badge>
                    {item.bimbinganBlock && (
                      <div
                        className="mt-1.5 max-w-52 rounded-lg border border-error-200 bg-error-50 p-2 dark:border-error-500/30 dark:bg-error-500/10"
                        data-testid="bimbingan-block"
                      >
                        <p className="flex items-center gap-1 text-xs font-semibold text-error-700 dark:text-error-400">
                          <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {item.bimbinganBlock.kind === "permanent"
                            ? t("Diblokir permanen")
                            : t("Diblokir sementara")}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-snug text-error-700/90 dark:text-error-300">
                          {item.bimbinganBlock.kind === "permanent"
                            ? t(
                                "2 jadwal berturut-turut dibatalkan otomatis (riwayat tidak diisi sebelum batas waktu sesi). Tidak bisa memilih jadwal sampai dibuka.",
                              )
                            : t(
                                "Jadwal dibatalkan otomatis (riwayat tidak diisi sebelum batas waktu sesi). Tidak bisa memilih jadwal sampai {date}.",
                                { date: formatBlockDate(locale, item.bimbinganBlock.until) },
                              )}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleUnblock(item)}
                          disabled={unblockingId === item.id}
                          className="mt-1.5 rounded-md bg-error-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-error-700 disabled:opacity-50"
                        >
                          {unblockingId === item.id ? t("Memproses…") : t("Buka blokir")}
                        </button>
                      </div>
                    )}
                    {item.plagiarismCheckCount > 0 && (
                      <p className="mt-1 text-xs text-gray-400">
                        {t("Turnitin: {status}", {
                          status: item.latestPlagiarismStatus
                            ? t(item.latestPlagiarismStatus)
                            : "-",
                        })}
                      </p>
                    )}
                    {(item.proposalApproved || item.sidangApproved) && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {item.proposalApproved && (
                          <span className="rounded-full bg-success-50 px-1.5 py-0.5 text-[10px] font-semibold text-success-700 dark:bg-success-500/15 dark:text-success-300">
                            {t("Semprop ✓")}
                          </span>
                        )}
                        {item.sidangApproved && (
                          <span className="rounded-full bg-success-50 px-1.5 py-0.5 text-[10px] font-semibold text-success-700 dark:bg-success-500/15 dark:text-success-300">
                            {t("Sidang ✓")}
                          </span>
                        )}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    {item.needsAttention ? (
                      <Badge size="sm" color="error">
                        {item.attentionStatus ? t(item.attentionStatus) : null}
                      </Badge>
                    ) : (
                      <span className="text-xs text-gray-400">-</span>
                    )}
                    {item.attentionNote && (
                      <p className="mt-1 max-w-40 text-xs text-gray-400">{item.attentionNote}</p>
                    )}
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    <div className="flex items-center gap-1.5">
                      <Badge size="sm" color={item.announcementAckAt ? "success" : "light"}>
                        {item.announcementAckAt ? t("Sudah") : t("Belum")}
                      </Badge>
                      {item.announcementAckAt && (
                        <button
                          type="button"
                          onClick={() => handleResetAnnouncement(item)}
                          disabled={resettingId === item.id}
                          className="flex h-6 w-6 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50"
                          title={t("Reset — arahkan ke pengumuman lagi saat login berikutnya")}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    <div className="flex items-center justify-end gap-1">
                      {item.status === "Selesai" ? (
                        <button
                          type="button"
                          onClick={() => handleFinish(item, "reopen")}
                          disabled={finishingId === item.id}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-50"
                          title={t("Buka kembali bimbingan")}
                        >
                          <Undo2 className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleFinish(item, "complete")}
                          disabled={item.plagiarismCheckCount === 0 || finishingId === item.id}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-success-600 hover:bg-success-50 disabled:cursor-not-allowed disabled:text-gray-300 disabled:hover:bg-transparent"
                          title={
                            item.plagiarismCheckCount === 0
                              ? t(
                                  "Belum bisa diselesaikan: mahasiswa belum mengajukan cek plagiarisme",
                                )
                              : t("Tandai selesai bimbingan / sidang")
                          }
                        >
                          <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      )}
                      <Link
                        href={`/admin-ifa/bimbingan/papan-tugas?student=${encodeURIComponent(item.id)}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-500/15"
                        title={t("Papan Tugas & Aktivitas")}
                      >
                        <KanbanSquare className="h-4 w-4" strokeWidth={1.75} />
                      </Link>
                      <Link
                        href={`/admin-ifa/bimbingan/${encodeURIComponent(item.id)}/riwayat?from=mahasiswa`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
                        title={t("Lihat progress")}
                      >
                        <Eye className="h-4 w-4" strokeWidth={1.75} />
                      </Link>
                      <Link
                        href={`/admin-ifa/bimbingan/${encodeURIComponent(item.id)}/edit`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
                        title={t("Edit")}
                      >
                        <PencilIcon className="size-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        disabled={busyId === item.id}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-50"
                        title={t("Hapus")}
                      >
                        <TrashBinIcon className="size-4" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <AdminTablePagination state={table} />
      </div>
    </div>
  );
}
