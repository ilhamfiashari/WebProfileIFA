"use client";

import Input from "@/components/form/input/InputField";
import Switch from "@/components/form/switch/Switch";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useT } from "@/i18n/client";
import { EyeIcon } from "@/icons";
import type { AdminPerwalianDocument } from "@/lib/adminApi";
import { RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { PerwalianDocumentPreviewModal } from "./PerwalianDocumentPreviewModal";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_FILES_PER_UPLOAD = 10;
const ACCEPTED_UPLOAD_MIMETYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];

function statusColor(status: AdminPerwalianDocument["status"]) {
  if (status === "Ready") return "success" as const;
  if (status === "Failed") return "error" as const;
  return "warning" as const;
}

function sourceTypeLabel(
  sourceType: AdminPerwalianDocument["sourceType"],
  t: (s: string) => string,
) {
  switch (sourceType) {
    case "pdf":
      return "PDF";
    case "pptx":
      return "PowerPoint";
    case "google_docs":
      return t("Google Docs");
    case "google_sheets":
      return "Google Sheets";
    case "google_slides":
      return "Google Slides";
  }
}

function unitCountLabel(doc: AdminPerwalianDocument, t: (s: string) => string) {
  if (!doc.pageCount) return "";
  if (doc.sourceType === "pptx") return `${doc.pageCount} ${t("slide")}`;
  if (doc.sourceType === "google_sheets") return `${doc.pageCount} sheet`;
  return `${doc.pageCount} ${t("halaman")}`;
}

function fileUrlFor(doc: AdminPerwalianDocument) {
  return `/api/admin/perwalian-chatbot/documents/${encodeURIComponent(doc.id)}/file`;
}

export function PerwalianDocumentsPanel({
  initialDocuments,
}: {
  initialDocuments: AdminPerwalianDocument[];
}) {
  const t = useT();
  const router = useRouter();
  const [documents, setDocuments] = useState(initialDocuments);
  const [mode, setMode] = useState<"upload" | "link">("upload");
  const [title, setTitle] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [linkUrl, setLinkUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<AdminPerwalianDocument | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    const res = await fetch("/api/admin/perwalian-chatbot/documents", { cache: "no-store" });
    if (res.ok) setDocuments(await res.json());
  };

  const resetForm = () => {
    setTitle("");
    setFiles([]);
    setLinkUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (files.length === 0) {
      setError(t("Pilih file PDF atau PowerPoint terlebih dahulu."));
      return;
    }
    if (files.length > MAX_FILES_PER_UPLOAD) {
      setError(t("Maksimal {n} file per unggahan.", { n: MAX_FILES_PER_UPLOAD }));
      return;
    }
    for (const file of files) {
      if (!ACCEPTED_UPLOAD_MIMETYPES.includes(file.type)) {
        setError(t("File harus berformat PDF atau PowerPoint (.pptx)."));
        return;
      }
      if (file.size > MAX_BYTES) {
        setError(t('Ukuran file "{name}" melebihi 5 MB.', { name: file.name }));
        return;
      }
    }

    setSubmitting(true);
    setError("");
    try {
      const formData = new FormData();
      for (const file of files) formData.append("files", file);
      // A shared title only makes sense for a single file — see the backend.
      if (files.length === 1 && title.trim()) formData.append("title", title.trim());
      const res = await fetch("/api/admin/perwalian-chatbot/documents", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        if (res.status === 413) {
          throw new Error(
            t(
              "Ukuran total unggahan terlalu besar. Maksimal 5 MB per file dan 30 MB untuk satu kali unggah.",
            ),
          );
        }
        throw new Error(t(data?.message || "Dokumen gagal diunggah."));
      }
      resetForm();
      await refresh();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Dokumen gagal diunggah."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddLink = async (event: React.FormEvent) => {
    event.preventDefault();
    const url = linkUrl.trim();
    if (!/^https?:\/\/docs\.google\.com\//.test(url)) {
      setError(t("Tautan harus link Google Docs, Sheets, atau Slides."));
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/admin/perwalian-chatbot/documents/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, title: title.trim() || undefined }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const message = Array.isArray(data?.message) ? data.message.join(". ") : data?.message;
        throw new Error(t(message || "Tautan gagal ditambahkan."));
      }
      resetForm();
      await refresh();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Tautan gagal ditambahkan."));
    } finally {
      setSubmitting(false);
    }
  };

  const setPublished = async (doc: AdminPerwalianDocument, published: boolean) => {
    setBusyId(doc.id);
    try {
      await fetch(`/api/admin/perwalian-chatbot/documents/${encodeURIComponent(doc.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published }),
      });
      await refresh();
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (doc: AdminPerwalianDocument) => {
    if (!window.confirm(t('Hapus "{title}"? Ini tidak bisa dibatalkan.', { title: doc.title })))
      return;
    setBusyId(doc.id);
    try {
      await fetch(`/api/admin/perwalian-chatbot/documents/${encodeURIComponent(doc.id)}`, {
        method: "DELETE",
      });
      await refresh();
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const reindex = async (doc: AdminPerwalianDocument) => {
    setBusyId(doc.id);
    try {
      await fetch(`/api/admin/perwalian-chatbot/documents/${encodeURIComponent(doc.id)}/reindex`, {
        method: "POST",
      });
      await refresh();
    } finally {
      setBusyId(null);
    }
  };

  // PDF: opens the preview modal. PPTX: browsers can't render it, so it
  // downloads instead (the backend sets Content-Disposition accordingly).
  // A Google-link source has no local file — it opens the original link.
  const openDocument = (doc: AdminPerwalianDocument) => {
    if (doc.sourceType === "pdf") {
      setPreviewDoc(doc);
      return;
    }
    if (doc.sourceType === "pptx") {
      window.open(fileUrlFor(doc), "_blank");
      return;
    }
    if (doc.sourceUrl) window.open(doc.sourceUrl, "_blank", "noreferrer");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-xl border border-dashed border-gray-300 p-4 dark:border-gray-700">
        <div className="inline-flex w-fit rounded-lg border border-gray-200 p-0.5 dark:border-gray-800">
          {(["upload", "link"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setMode(option);
                setError("");
              }}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                mode === option
                  ? "bg-brand-500 text-white"
                  : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              }`}
            >
              {option === "upload" ? t("Unggah file") : t("Pakai tautan Google")}
            </button>
          ))}
        </div>

        {mode === "upload" ? (
          <form onSubmit={handleUpload} className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={
                  files.length > 1
                    ? t("Judul (hanya dipakai untuk 1 file)")
                    : t("Judul dokumen (opsional, default nama file)")
                }
                disabled={files.length > 1}
                className="rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 disabled:opacity-50 dark:border-gray-700 dark:text-white/90"
              />
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
                className="text-sm text-gray-500 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-brand-500 hover:file:bg-brand-100 dark:text-gray-400 dark:file:bg-brand-500/10 dark:file:text-brand-400"
              />
            </div>
            {files.length > 1 && (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("{n} file dipilih.", { n: files.length })}
              </p>
            )}
            {error && <p className="text-sm text-error-500">{error}</p>}
            <div>
              <Button type="submit" size="sm" loading={submitting}>
                <UploadCloud className="mr-1.5 h-4 w-4" />
                {t("Unggah Dokumen")}
              </Button>
            </div>
            <p className="text-xs text-gray-400">
              {t(
                "PDF atau PowerPoint, maksimal 5 MB per file. Bisa unggah beberapa sekaligus. Isinya diekstrak otomatis supaya bisa dicari.",
              )}
            </p>
          </form>
        ) : (
          <form onSubmit={handleAddLink} className="flex flex-col gap-3">
            <Input
              type="url"
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              placeholder={t("https://docs.google.com/document/d/…")}
            />
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={t("Judul dokumen (opsional)")}
                className="rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 dark:border-gray-700 dark:text-white/90"
              />
              <Button type="submit" size="sm" loading={submitting}>
                {t("Tambah Tautan")}
              </Button>
            </div>
            {error && <p className="text-sm text-error-500">{error}</p>}
            <p className="text-xs text-gray-400">
              {t(
                'Link Google Docs, Sheets (semua sheet ikut terbaca), atau Slides. Dokumen harus dibagikan sebagai "Siapa saja yang memiliki link".',
              )}
            </p>
          </form>
        )}
      </div>

      {/* Fixed per-column widths (not percentages): Jenis/Status/Terbit/Aksi
       * each need a real minimum regardless of viewport (a badge, a switch,
       * three 32px icon buttons don't compress), so their widths add up to
       * more than a phone screen on purpose — that's what makes this
       * scroll horizontally there instead of squeezing the header labels
       * apart with no content to anchor them (min-w-full alone, with no
       * width per column, let the browser spread them evenly). */}
      <div className="overflow-x-auto">
        <Table className="table-fixed">
          <TableHeader className="border-b border-gray-100 dark:border-gray-800">
            <TableRow>
              <TableCell
                isHeader
                className="w-40 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                {t("Dokumen")}
              </TableCell>
              <TableCell
                isHeader
                className="w-28 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                {t("Jenis")}
              </TableCell>
              <TableCell
                isHeader
                className="w-28 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                {t("Status")}
              </TableCell>
              <TableCell
                isHeader
                className="w-20 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                {t("Terbit")}
              </TableCell>
              <TableCell isHeader className="w-32 px-3 py-2">
                <span className="sr-only">{t("Aksi")}</span>
              </TableCell>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {documents.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="px-3 py-8 text-center text-sm text-gray-500 dark:text-gray-400"
                >
                  {t("Belum ada dokumen.")}
                </TableCell>
              </TableRow>
            )}
            {documents.map((doc) => (
              <TableRow key={doc.id}>
                <TableCell className="px-3 py-3 text-sm">
                  <p className="font-medium text-gray-800 dark:text-white/90">{doc.title}</p>
                  <p className="text-xs text-gray-400">
                    {doc._count.chunks} {t("bagian")}
                    {unitCountLabel(doc, t) ? ` · ${unitCountLabel(doc, t)}` : ""}
                  </p>
                  {doc.status === "Failed" && doc.errorMessage && (
                    <p className="mt-1 text-xs text-error-500">{doc.errorMessage}</p>
                  )}
                </TableCell>
                <TableCell className="px-3 py-3 text-xs text-gray-500 dark:text-gray-400">
                  {sourceTypeLabel(doc.sourceType, t)}
                </TableCell>
                <TableCell className="px-3 py-3">
                  <Badge size="sm" color={statusColor(doc.status)}>
                    {doc.status === "Ready"
                      ? t("Siap")
                      : doc.status === "Failed"
                        ? t("Gagal")
                        : t("Memproses")}
                  </Badge>
                </TableCell>
                <TableCell className="px-3 py-3">
                  <Switch
                    key={doc.id}
                    label=""
                    defaultChecked={doc.published}
                    disabled={busyId === doc.id}
                    onChange={(checked) => setPublished(doc, checked)}
                  />
                </TableCell>
                <TableCell className="px-3 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => openDocument(doc)}
                      title={t("Lihat")}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                    >
                      <EyeIcon className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => reindex(doc)}
                      disabled={busyId === doc.id}
                      title={t("Sinkronkan")}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-white/5"
                    >
                      <RefreshCw className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(doc)}
                      disabled={busyId === doc.id}
                      title={t("Hapus")}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-error-500/10"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {previewDoc && (
        <PerwalianDocumentPreviewModal
          title={previewDoc.title}
          fileUrl={fileUrlFor(previewDoc)}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
}
