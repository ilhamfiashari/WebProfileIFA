"use client";

import Input from "@/components/form/input/InputField";
import Switch from "@/components/form/switch/Switch";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { intlTag } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import type { AdminPerwalianDocument } from "@/lib/adminApi";
import { ExternalLink, FileText, Search, Trash2, UploadCloud, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  AdminTableEmptyRow,
  AdminTablePagination,
  useAdminTable,
} from "../_shared/AdminTableTools";
import { PerwalianDocumentPreviewModal } from "./PerwalianDocumentPreviewModal";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_FILES_PER_UPLOAD = 10;
const ACCEPTED_UPLOAD_MIMETYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];

const SOURCE_TYPE_LABELS: Record<AdminPerwalianDocument["sourceType"], string> = {
  pdf: "PDF",
  pptx: msg("PowerPoint"),
  google_docs: msg("Google Docs"),
  google_sheets: msg("Google Sheets"),
  google_slides: msg("Google Slides"),
};

const STATUS_LABELS: Record<AdminPerwalianDocument["status"], string> = {
  Ready: msg("Siap"),
  Failed: msg("Gagal"),
  Processing: msg("Memproses"),
};

function statusColor(status: AdminPerwalianDocument["status"]) {
  if (status === "Ready") return "success" as const;
  if (status === "Failed") return "error" as const;
  return "warning" as const;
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
  const locale = useLocale();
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

  // Filters above the table — kept separate from useAdminTable's own search
  // box since the mockup's bar is search + two dropdowns + Reset, not the
  // search + sort + page-size shape that hook's own toolbar renders.
  const [sourceTypeFilter, setSourceTypeFilter] = useState<"all" | AdminPerwalianDocument["sourceType"]>(
    "all",
  );
  const [statusFilter, setStatusFilter] = useState<"all" | AdminPerwalianDocument["status"]>("all");

  const filteredDocuments = useMemo(
    () =>
      documents.filter(
        (doc) =>
          (sourceTypeFilter === "all" || doc.sourceType === sourceTypeFilter) &&
          (statusFilter === "all" || doc.status === statusFilter),
      ),
    [documents, sourceTypeFilter, statusFilter],
  );

  const table = useAdminTable({
    items: filteredDocuments,
    searchText: (doc) => doc.title,
    sortOptions: [{ value: "default", label: msg("Default"), compare: () => 0 }],
    initialSort: "default",
  });

  const [selectedId, setSelectedId] = useState<string | null>(initialDocuments[0]?.id ?? null);
  const selected = documents.find((doc) => doc.id === selectedId) ?? null;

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
      if (selectedId === doc.id) setSelectedId(null);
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

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "medium", timeStyle: "short" }).format(
      new Date(value),
    );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="font-semibold text-gray-800 dark:text-white/90">{t("Dokumen Acuan")}</h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t("Unggah dan kelola dokumen yang digunakan chatbot sebagai sumber jawaban.")}
        </p>
      </div>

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

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            role="searchbox"
            value={table.query}
            onChange={(event) => table.setQuery(event.target.value)}
            placeholder={t("Cari judul dokumen...")}
            className="h-10 w-full rounded-lg border border-gray-300 bg-transparent pl-9 pr-3 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
        <select
          value={sourceTypeFilter}
          onChange={(event) => setSourceTypeFilter(event.target.value as typeof sourceTypeFilter)}
          aria-label={t("Filter jenis dokumen")}
          className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
        >
          <option value="all">{t("Semua Jenis")}</option>
          {Object.entries(SOURCE_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {t(label)}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
          aria-label={t("Filter status dokumen")}
          className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
        >
          <option value="all">{t("Semua Status")}</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {t(label)}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            table.setQuery("");
            setSourceTypeFilter("all");
            setStatusFilter("all");
          }}
          className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          <X className="size-4" />
          {t("Reset")}
        </button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
          {/* Fixed per-column widths (not percentages): Jenis/Bagian/Status/
           * Terbit each need a real minimum regardless of viewport, so their
           * widths add up to more than a phone screen on purpose — that's
           * what makes this scroll horizontally there instead of squeezing
           * the header labels apart with no content to anchor them. */}
          <div className="overflow-x-auto">
            <Table className="table-fixed">
              <TableHeader className="border-b border-gray-100 dark:border-gray-800">
                <TableRow>
                  <TableCell
                    isHeader
                    className="w-48 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    {t("Dokumen")}
                  </TableCell>
                  <TableCell
                    isHeader
                    className="w-24 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    {t("Jenis")}
                  </TableCell>
                  <TableCell
                    isHeader
                    className="w-24 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    {t("Bagian")}
                  </TableCell>
                  <TableCell
                    isHeader
                    className="w-24 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    {t("Status")}
                  </TableCell>
                  <TableCell
                    isHeader
                    className="w-20 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400"
                  >
                    {t("Terbit")}
                  </TableCell>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                {table.visibleItems.length === 0 && (
                  <AdminTableEmptyRow colSpan={5} filtered={documents.length > 0} />
                )}
                {table.visibleItems.map((doc) => (
                  <TableRow
                    key={doc.id}
                    onClick={() => setSelectedId(doc.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedId === doc.id
                        ? "bg-brand-50 dark:bg-brand-500/10"
                        : "hover:bg-gray-50 dark:hover:bg-white/3"
                    }`}
                  >
                    <TableCell className="px-3 py-3 text-sm">
                      <p className="font-medium text-gray-800 dark:text-white/90">{doc.title}</p>
                      {doc.status === "Failed" && doc.errorMessage && (
                        <p className="mt-1 text-xs text-error-500">{doc.errorMessage}</p>
                      )}
                    </TableCell>
                    <TableCell className="px-3 py-3 text-xs text-gray-500 dark:text-gray-400">
                      {t(SOURCE_TYPE_LABELS[doc.sourceType])}
                    </TableCell>
                    <TableCell className="px-3 py-3 text-xs text-gray-500 dark:text-gray-400">
                      {doc._count.chunks} {t("bagian")}
                    </TableCell>
                    <TableCell className="px-3 py-3">
                      <Badge size="sm" color={statusColor(doc.status)}>
                        {t(STATUS_LABELS[doc.status])}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-3 py-3" onClick={(event) => event.stopPropagation()}>
                      <Switch
                        key={doc.id}
                        label=""
                        defaultChecked={doc.published}
                        disabled={busyId === doc.id}
                        onChange={(checked) => setPublished(doc, checked)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <AdminTablePagination state={table} />
        </div>

        {/* Detail panel — the selected row's full record and its actions
         * (view/delete), which used to live as per-row icon buttons in the
         * table itself. */}
        <div className="h-fit rounded-xl border border-gray-200 p-5 dark:border-gray-800">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="font-semibold text-gray-800 dark:text-white/90">{t("Detail Dokumen")}</h3>
            {selected && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label={t("Tutup")}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {!selected ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/5">
                <FileText className="size-7" />
              </span>
              <p className="mt-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("Pilih dokumen untuk melihat detail.")}
              </p>
              <p className="text-xs text-gray-400">
                {t("Klik salah satu baris pada daftar dokumen di sebelah kiri.")}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-error-50 text-error-500 dark:bg-error-500/15">
                  <FileText className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="break-words font-semibold text-gray-800 dark:text-white/90">
                    {selected.title}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-400">
                    {t("Diunggah {date}", { date: formatDate(selected.createdAt) })}
                  </p>
                </div>
              </div>

              <dl className="flex flex-col gap-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-gray-500 dark:text-gray-400">{t("Jenis")}</dt>
                  <dd className="font-medium text-gray-800 dark:text-white/90">
                    {t(SOURCE_TYPE_LABELS[selected.sourceType])}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-gray-500 dark:text-gray-400">{t("Jumlah Bagian")}</dt>
                  <dd className="font-medium text-gray-800 dark:text-white/90">
                    {selected._count.chunks} {t("bagian")}
                    {unitCountLabel(selected, t) ? ` · ${unitCountLabel(selected, t)}` : ""}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-gray-500 dark:text-gray-400">{t("Status")}</dt>
                  <dd>
                    <Badge size="sm" color={statusColor(selected.status)}>
                      {selected.status === "Ready"
                        ? t("Siap digunakan")
                        : t(STATUS_LABELS[selected.status])}
                    </Badge>
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <dt className="pt-1 text-gray-500 dark:text-gray-400">{t("Terbit")}</dt>
                  <dd className="flex flex-col items-end gap-1.5">
                    <Switch
                      key={selected.id}
                      label=""
                      defaultChecked={selected.published}
                      disabled={busyId === selected.id}
                      onChange={(checked) => setPublished(selected, checked)}
                    />
                    <p className="max-w-44 text-right text-xs text-gray-400">
                      {t("Dokumen digunakan sebagai sumber jawaban chatbot.")}
                    </p>
                  </dd>
                </div>
              </dl>

              <div className="flex flex-col gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => openDocument(selected)}
                  className="flex h-10 items-center justify-center gap-2 rounded-lg border border-brand-200 text-sm font-medium text-brand-600 hover:bg-brand-50 dark:border-brand-500/30 dark:text-brand-400 dark:hover:bg-brand-500/10"
                >
                  <ExternalLink className="size-4" />
                  {t("Lihat Isi Dokumen")}
                </button>
                <button
                  type="button"
                  onClick={() => reindex(selected)}
                  disabled={busyId === selected.id}
                  className="flex h-10 items-center justify-center gap-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
                >
                  {t("Sinkronkan Ulang")}
                </button>
                <button
                  type="button"
                  onClick={() => remove(selected)}
                  disabled={busyId === selected.id}
                  className="flex h-10 items-center justify-center gap-2 rounded-lg border border-error-200 text-sm font-medium text-error-600 hover:bg-error-50 disabled:opacity-50 dark:border-error-500/30 dark:text-error-400 dark:hover:bg-error-500/10"
                >
                  <Trash2 className="size-4" />
                  {t("Hapus Dokumen")}
                </button>
              </div>
            </div>
          )}
        </div>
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
