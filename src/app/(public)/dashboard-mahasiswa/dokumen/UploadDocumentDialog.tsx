"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { UploadCloud, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonVariants } from "../../_components/ui/button";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";

const DOCUMENT_CATEGORIES = [
  "Bab I - Pendahuluan",
  "Bab II - Tinjauan Pustaka",
  "Bab III - Metodologi",
  msg("Bab IV - Hasil dan Pembahasan"),
  "Bab V - Penutup",
];

export function UploadDocumentDialog() {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState(DOCUMENT_CATEGORIES[0]);
  const [title, setTitle] = useState("");
  const [driveLink, setDriveLink] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setCategory(DOCUMENT_CATEGORIES[0]);
    setTitle("");
    setDriveLink("");
    setError("");
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/thesis-documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          title: title.trim() || undefined,
          driveLink: driveLink.trim(),
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Dokumen gagal ditambahkan."));
      }
      reset();
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Dokumen gagal ditambahkan."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className={`inline-flex items-center gap-2 ${buttonVariants({ size: "sm" })}`}
        >
          <UploadCloud className="h-4 w-4" />
          {t("Unggah Dokumen")}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-border bg-background p-6 shadow-xl">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-base font-semibold text-foreground">
              {t("Unggah Dokumen TA")}
            </Dialog.Title>
            <Dialog.Close
              className="rounded-full p-1.5 text-muted-foreground hover:bg-accent"
              aria-label={t("Tutup")}
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {t("Kategori")}
              </label>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              >
                {DOCUMENT_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {t(option)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {t("Judul Dokumen (opsional)")}
              </label>
              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={t("Contoh: Draft Bab 3")}
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {t("Link Google Drive")}
              </label>
              <input
                type="url"
                required
                value={driveLink}
                onChange={(event) => setDriveLink(event.target.value)}
                placeholder={t("https://drive.google.com/...")}
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {t("Pastikan link dapat diakses oleh dosen pembimbing.")}
              </p>
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={submitting || !driveLink.trim()}
              className={buttonVariants({ size: "sm" })}
            >
              {submitting ? t("Menyimpan…") : t("Simpan Dokumen")}
            </button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
