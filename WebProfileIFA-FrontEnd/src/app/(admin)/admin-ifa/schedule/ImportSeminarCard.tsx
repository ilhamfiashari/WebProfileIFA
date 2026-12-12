"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Alert from "@/components/ui/alert/Alert";
import { useT } from "@/i18n/client";
import { UploadCloud } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type ImportSummary = {
  totalRows: number;
  matched: number;
  created: number;
  skipped: number;
  conflicts: string[];
  errors: string[];
};

export function ImportSeminarCard() {
  const t = useT();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [initials, setInitials] = useState("IFA");
  const [importing, setImporting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [error, setError] = useState("");

  const uploadFile = async (file: File) => {
    setImporting(true);
    setError("");
    setSummary(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("initials", initials);
      const response = await fetch("/api/admin/schedule/import-seminar", {
        method: "POST",
        body: formData,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(t(data?.message || "Import gagal."));
      }
      setSummary(data as ImportSummary);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Import gagal."));
    } finally {
      setImporting(false);
    }
  };

  const handleFileInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) uploadFile(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) uploadFile(file);
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <h2 className="flex items-center gap-2 text-base font-semibold text-gray-800 dark:text-white/90">
        <UploadCloud className="h-5 w-5 text-brand-500" strokeWidth={2} />
        {t("Import Jadwal Seminar TA")}
      </h2>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        {t(
          "Upload file Excel jadwal sidang dari prodi. Hanya baris yang memuat inisial di bawah (kolom spv_1, spv_2, examiner_1, atau examiner_2) yang masuk ke kalender.",
        )}
      </p>

      <div className="mt-4 max-w-45">
        <Label htmlFor="initials">{t("Inisial dosen")}</Label>
        <Input
          id="initials"
          value={initials}
          onChange={(event) => setInitials(event.target.value.toUpperCase())}
          hint={t("Baris tanpa inisial ini diabaikan.")}
        />
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`mt-4 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
          dragOver
            ? "border-brand-400 bg-brand-50 dark:bg-brand-500/10"
            : "border-gray-300 dark:border-gray-700"
        }`}
      >
        <UploadCloud className="h-8 w-8 text-gray-400" strokeWidth={1.5} />
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {importing ? t("Mengimpor…") : t("Drag & drop file Excel di sini")}
        </p>
        <p className="text-xs text-gray-400">{t("atau")}</p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={handleFileInput}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={importing || !initials.trim()}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          {t("Pilih File Excel")}
        </button>
      </div>

      <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
        {t(
          "Kolom wajib di baris pertama: Date, Start Time, End Time, spv_1, spv_2, examiner_1, examiner_2. Format tanggal:",
        )}{" "}
        <code>{t("Senin, 08 Juni 2026")}</code>
        {t(". Maks. 2 MB.")}
      </p>

      {error && <Alert variant="error" title={t("Import gagal")} message={error} />}

      {summary && (
        <div className="mt-4 flex flex-col gap-3">
          <Alert
            variant={summary.created > 0 ? "success" : "info"}
            title={t("Import selesai")}
            message={t(
              "{matched} dari {totalRows} baris memuat inisial {initials} — {created} ditambahkan ke kalender, {skipped} dilewati.",
              {
                matched: summary.matched,
                totalRows: summary.totalRows,
                initials,
                created: summary.created,
                skipped: summary.skipped,
              },
            )}
          />

          {summary.conflicts.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/30">
              <p className="text-sm font-semibold text-red-700 dark:text-red-400">
                {t("{count} jadwal bentrok", { count: summary.conflicts.length })}
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-700 dark:text-red-300">
                {summary.conflicts.map((conflict) => (
                  <li key={conflict}>{conflict}</li>
                ))}
              </ul>
            </div>
          )}

          {summary.errors.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
              <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                {t("Baris yang dilewati")}
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-700 dark:text-amber-300">
                {summary.errors.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
