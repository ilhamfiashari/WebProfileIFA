"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import type { MyPlagiarismCheck } from "@/utils/api";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { buttonVariants } from "../../_components/ui/button";

const MAX_FILE_BYTES = 1024 * 1024;

function formatDateLabel(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export function PlagiarismCheckForm({ existing }: { existing: MyPlagiarismCheck | null }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [driveFolderLink, setDriveFolderLink] = useState(existing?.driveFolderLink ?? "");
  const [examDate, setExamDate] = useState(existing?.examDate.slice(0, 10) ?? "");
  const [selectedFileName, setSelectedFileName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const locked = existing?.status === "Disetujui";

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const file = fileInputRef.current?.files?.[0];
    if (!driveFolderLink.trim() || !examDate || (!file && !existing?.bapDocumentName)) {
      setError(t("Semua field wajib diisi, termasuk dokumen BAP."));
      return;
    }
    if (file && file.size > MAX_FILE_BYTES) {
      setError(t("Ukuran file BAP maksimal 1MB."));
      return;
    }
    setSubmitting(true);
    setError("");
    setSuccess(false);
    try {
      const formData = new FormData();
      formData.set("driveFolderLink", driveFolderLink.trim());
      formData.set("examDate", examDate);
      if (file) formData.set("bapDocument", file);

      const response = await fetch("/api/plagiarism-check", { method: "POST", body: formData });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(t(data?.message || "Pengajuan gagal dikirim."));
      }

      if (fileInputRef.current) fileInputRef.current.value = "";
      setSelectedFileName("");
      setSuccess(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Pengajuan gagal dikirim."));
    } finally {
      setSubmitting(false);
    }
  };

  if (locked) {
    return (
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-5 shadow-sm">
        <div className="flex items-start gap-3 rounded-xl border border-emerald-300/50 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {t("Cek plagiarisme kamu sudah")} <strong>{t("disetujui")}</strong>{" "}
            {t("dosen pembimbing. Hubungi dosen pembimbing jika ada perubahan yang diperlukan.")}
            {existing?.dosenNotes ? ` ${t("Catatan dosen:")} ${existing.dosenNotes}` : ""}
          </p>
        </div>
        <dl className="grid gap-3 text-sm">
          <div>
            <dt className="text-xs font-medium text-muted-foreground">
              {t("Link Folder Drive TA")}
            </dt>
            <dd className="break-all text-foreground">{existing?.driveFolderLink}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">
              {t("Tanggal Sidang Akhir")}
            </dt>
            <dd className="text-foreground">
              {existing && formatDateLabel(locale, existing.examDate)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">{t("Dokumen BAP")}</dt>
            <dd className="text-foreground">
              <a
                href="/api/plagiarism-check/file"
                className="font-semibold text-primary hover:underline"
              >
                {existing?.bapDocumentName}
              </a>
            </dd>
          </div>
        </dl>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-5 shadow-sm"
    >
      {existing?.status === "Perlu Revisi" && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300/50 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {t("Dosen pembimbing meminta revisi.")}
            {existing.dosenNotes ? ` ${t("Catatan dosen:")} ${existing.dosenNotes}` : ""}{" "}
            {t("Silakan perbaiki dan unggah ulang dokumen BAP di bawah.")}
          </p>
        </div>
      )}
      {existing?.status === "Menunggu" && (
        <p className="text-xs text-muted-foreground">
          {t(
            "Pengajuan kamu sedang menunggu peninjauan dosen pembimbing. Kamu masih bisa memperbarui data di bawah selama belum ditinjau.",
          )}
        </p>
      )}

      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          {t("Link Folder Drive TA")}
        </label>
        <input
          type="url"
          value={driveFolderLink}
          onChange={(event) => setDriveFolderLink(event.target.value)}
          placeholder={t("https://drive.google.com/drive/folders/...")}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
        />
        <div className="mt-2 flex items-start gap-2 rounded-lg border border-sky-300/50 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-100">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {t(
              "Masukkan link folder Google Drive yang berisi dokumen tugas akhir kamu. Pastikan folder tersebut dapat diakses (open access) agar dosen bisa menambahkan file hasil cek Turnitin ke dalamnya.",
            )}
          </p>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          {t("Tanggal Sidang Akhir")}
        </label>
        <input
          type="date"
          value={examDate}
          onChange={(event) => setExamDate(event.target.value)}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          {t("Upload Dokumen BAP Sidang Akhir (PDF, maks. 1MB)")}
          {existing?.bapDocumentName
            ? t(" — opsional, biarkan kosong untuk memakai dokumen yang sudah tersimpan")
            : ""}
        </label>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          onChange={(event) => setSelectedFileName(event.target.files?.[0]?.name ?? "")}
          className="block w-full text-sm text-foreground file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
        />
        {selectedFileName ? (
          <p className="mt-1 text-xs text-muted-foreground">{selectedFileName}</p>
        ) : (
          existing?.bapDocumentName && (
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Dokumen tersimpan:")} {existing.bapDocumentName}
              {t(". Pilih file baru untuk menggantinya.")}
            </p>
          )
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {t("Format PDF, ukuran file maksimal 1MB.")}
        </p>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
      {success && (
        <p className="text-xs font-semibold text-emerald-600">
          {t(
            "Pengajuan kamu sudah terkirim. Dosen pembimbing akan meninjau dan mengirimkan hasilnya lewat email.",
          )}
        </p>
      )}

      <div>
        <button type="submit" disabled={submitting} className={buttonVariants({ size: "sm" })}>
          {submitting ? t("Mengirim…") : t("Kirim Pengajuan")}
        </button>
      </div>
    </form>
  );
}
