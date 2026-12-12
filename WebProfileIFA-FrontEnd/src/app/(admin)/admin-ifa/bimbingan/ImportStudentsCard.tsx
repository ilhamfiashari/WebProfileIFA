"use client";

import Alert from "@/components/ui/alert/Alert";
import { useT } from "@/i18n/client";
import { UploadCloud } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type ImportSummary = {
  created: number;
  skipped: number;
  errors: string[];
};

export function ImportStudentsCard() {
  const t = useT();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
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
      const response = await fetch("/api/admin/thesis-students/import", {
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
        {t("Import Data Mahasiswa")}
      </h2>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        {t(
          "Import data mahasiswa bimbingan dari file Excel (.xlsx) untuk mempercepat pengelolaan data.",
        )}
      </p>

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
          disabled={importing}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          {t("Pilih File Excel")}
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
        <a
          href="/templates/mahasiswa-bimbingan-template.xlsx"
          download
          className="font-medium text-brand-500 hover:underline"
        >
          {t("Download template Excel")}
        </a>
        <span>{t("Format: .xlsx (Maks. 2 MB)")}</span>
      </div>
      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
        {t(
          "Kolom: NIM, NAMA, Email, Judul TA, Skema (opsional — Reguler/Capstone/Teknologi Tepat Guna). NIM yang duplikat (di file yang sama atau sudah terdaftar) tidak akan dimasukkan.",
        )}
      </p>

      {error && <Alert variant="error" title={t("Import gagal")} message={error} />}
      {summary && (
        <Alert
          variant={summary.errors.length > 0 ? "warning" : "success"}
          title={t("Import selesai")}
          message={t(
            "{created} ditambahkan, {skipped} dilewati (NIM yang sudah ada tidak ditimpa).",
            { created: summary.created, skipped: summary.skipped },
          )}
        />
      )}
    </div>
  );
}
