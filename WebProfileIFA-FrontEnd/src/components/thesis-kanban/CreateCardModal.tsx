"use client";

import { useLocale, useT } from "@/i18n/client";
import {
  type AvailableRiwayatDocument,
  KANBAN_CATEGORIES,
  KANBAN_COLUMNS,
  type KanbanAssignee,
  type KanbanColumnId,
  type KanbanLabel,
  type KanbanLabelColor,
  type KanbanPriority,
  type KanbanTeamMember,
  LABEL_COLOR_CLASS,
  LABEL_COLOR_SWATCH,
  PRIORITY_META,
} from "@/lib/thesis-kanban-types";
import {
  Calendar,
  Check,
  FileText,
  FolderOpen,
  Link2,
  Paperclip,
  Plus,
  Tag,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

const LABEL_COLORS: KanbanLabelColor[] = [
  "blue",
  "emerald",
  "amber",
  "rose",
  "violet",
  "cyan",
  "slate",
];

const QUICK_LABELS: ReadonlyArray<KanbanLabel> = [
  { text: "Penulisan", color: "blue" },
  { text: "Coding", color: "emerald" },
  { text: "UI/UX", color: "violet" },
  { text: "Pengujian", color: "amber" },
  { text: "Revisi", color: "rose" },
  { text: "Riset", color: "cyan" },
];

export interface InitialAttachmentDraft {
  sourceType: "link" | "thesis_document" | "thesis_progress";
  sourceId?: string;
  title: string;
  url: string;
}

export interface CreateCardSubmitPayload {
  title: string;
  description: string | null;
  column: KanbanColumnId;
  priority: KanbanPriority;
  category: string;
  dueDate: string | null;
  labels: KanbanLabel[];
  assignees: KanbanAssignee[];
  initialAttachments: InitialAttachmentDraft[];
}

interface CreateCardModalProps {
  open: boolean;
  defaultColumn: KanbanColumnId;
  isStudent: boolean;
  teamMembers: KanbanTeamMember[];
  availableDocuments: AvailableRiwayatDocument[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateCardSubmitPayload) => Promise<void>;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function CreateCardModal({
  open,
  defaultColumn,
  isStudent,
  teamMembers,
  availableDocuments,
  submitting,
  onClose,
  onSubmit,
}: CreateCardModalProps) {
  const t = useT();
  const locale = useLocale();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [column, setColumn] = useState<KanbanColumnId>(defaultColumn);
  const [priority, setPriority] = useState<KanbanPriority>("medium");
  const [category, setCategory] = useState<string>("Umum");
  const [dueDate, setDueDate] = useState("");
  const [labels, setLabels] = useState<KanbanLabel[]>([]);
  const [labelText, setLabelText] = useState("");
  const [labelColor, setLabelColor] = useState<KanbanLabelColor>("blue");
  const [assignees, setAssignees] = useState<KanbanAssignee[]>([]);
  const [attachments, setAttachments] = useState<InitialAttachmentDraft[]>([]);

  // Attachment picker inside create modal
  const [attachTab, setAttachTab] = useState<"none" | "riwayat" | "link">("none");
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setColumn(defaultColumn);
    setTitle("");
    setDescription("");
    setPriority("medium");
    setCategory("Umum");
    setDueDate("");
    setLabels([]);
    setLabelText("");
    setAssignees([]);
    setAttachments([]);
    setAttachTab("none");
    setLinkTitle("");
    setLinkUrl("");
    setLocalError(null);
  }, [open, defaultColumn]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const toggleLabel = (preset: KanbanLabel) => {
    const exists = labels.some((l) => l.text.toLowerCase() === preset.text.toLowerCase());
    if (exists) {
      setLabels((prev) => prev.filter((l) => l.text.toLowerCase() !== preset.text.toLowerCase()));
    } else if (labels.length < 6) {
      setLabels((prev) => [...prev, preset]);
    }
  };

  const addCustomLabel = () => {
    const trimmed = labelText.trim();
    if (!trimmed || labels.length >= 6) return;
    if (!labels.some((l) => l.text.toLowerCase() === trimmed.toLowerCase())) {
      setLabels((prev) => [...prev, { text: trimmed.slice(0, 32), color: labelColor }]);
    }
    setLabelText("");
  };

  const toggleAssignee = (member: KanbanTeamMember) => {
    const email = member.email.toLowerCase();
    const exists = assignees.some((a) => a.email.toLowerCase() === email);
    if (exists) {
      setAssignees((prev) => prev.filter((a) => a.email.toLowerCase() !== email));
    } else {
      setAssignees((prev) => [...prev, { email, name: member.name, nim: member.nim }]);
    }
  };

  const addLinkDraft = () => {
    const cleanUrl = linkUrl.trim();
    if (!cleanUrl) return;
    try {
      const parsed = new URL(cleanUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        setLocalError(t("Tautan harus diawali http:// atau https://"));
        return;
      }
    } catch {
      setLocalError(t("Format URL tautan tidak valid."));
      return;
    }
    setLocalError(null);
    setAttachments((prev) => [
      ...prev,
      {
        sourceType: "link",
        title: linkTitle.trim() || new URL(cleanUrl).hostname.replace(/^www\./, ""),
        url: cleanUrl,
      },
    ]);
    setLinkTitle("");
    setLinkUrl("");
    setAttachTab("none");
  };

  const toggleExistingDocDraft = (doc: AvailableRiwayatDocument) => {
    const exists = attachments.some(
      (a) => a.sourceType === doc.sourceType && a.sourceId === doc.sourceId,
    );
    if (exists) {
      setAttachments((prev) =>
        prev.filter((a) => !(a.sourceType === doc.sourceType && a.sourceId === doc.sourceId)),
      );
    } else {
      setAttachments((prev) => [
        ...prev,
        {
          sourceType: doc.sourceType,
          sourceId: doc.sourceId,
          title: doc.title,
          url: doc.url,
        },
      ]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setLocalError(t("Judul kartu tugas wajib diisi."));
      return;
    }
    setLocalError(null);
    await onSubmit({
      title: trimmed,
      description: description.trim() || null,
      column,
      priority,
      category,
      dueDate: dueDate || null,
      labels,
      assignees,
      initialAttachments: attachments,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <button
        type="button"
        aria-label={t("Tutup form tambah kartu")}
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-xs"
      />
      <dialog
        open
        aria-modal="true"
        aria-label={isStudent ? t("Buat Kartu Tugas Baru") : t("Berikan Tugas ke Mahasiswa")}
        className="relative z-10 m-0 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-0 text-inherit shadow-2xl dark:border-gray-800 dark:bg-gray-950"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-6 py-4 dark:border-gray-800">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              {isStudent ? t("Buat Kartu Tugas Baru") : t("Berikan Tugas ke Mahasiswa")}
            </h2>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              {t("Isi detail target tugas secara lengkap agar mudah dipantau bersama.")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800"
            aria-label={t("Tutup")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {localError && (
              <output className="block rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                {localError}
              </output>
            )}

            {/* Title */}
            <div>
              <label
                htmlFor="create-card-title"
                className="mb-1.5 block text-xs font-semibold text-gray-700 dark:text-gray-300"
              >
                {t("Judul Kartu Tugas")} *
              </label>
              <input
                id="create-card-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                placeholder={t("Contoh: Selesaikan revisi Bab II Tinjauan Pustaka")}
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-base font-medium text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
            </div>

            {/* Grid: Column, Bab/Category, Priority, Due Date */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="create-card-column"
                  className="mb-1 block text-xs font-semibold text-gray-700 dark:text-gray-300"
                >
                  {t("Daftar / Kolom")}
                </label>
                <select
                  id="create-card-column"
                  value={column}
                  onChange={(e) => setColumn(e.target.value as KanbanColumnId)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                >
                  {KANBAN_COLUMNS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locale === "en" ? c.labelEn : c.labelId}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="create-card-category"
                  className="mb-1 block text-xs font-semibold text-gray-700 dark:text-gray-300"
                >
                  {t("Bab / Tahap")}
                </label>
                <select
                  id="create-card-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                >
                  {KANBAN_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="create-card-priority"
                  className="mb-1 block text-xs font-semibold text-gray-700 dark:text-gray-300"
                >
                  {t("Prioritas")}
                </label>
                <select
                  id="create-card-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as KanbanPriority)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                >
                  {(Object.keys(PRIORITY_META) as KanbanPriority[]).map((p) => (
                    <option key={p} value={p}>
                      {locale === "en" ? PRIORITY_META[p].labelEn : PRIORITY_META[p].labelId}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="create-card-due"
                  className="mb-1 flex items-center gap-1 text-xs font-semibold text-gray-700 dark:text-gray-300"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  {t("Tenggat")}
                </label>
                <input
                  id="create-card-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="create-card-desc"
                className="mb-1.5 block text-xs font-semibold text-gray-700 dark:text-gray-300"
              >
                {t("Deskripsi & Rincian Tugas")}
              </label>
              <textarea
                id="create-card-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={4000}
                placeholder={t(
                  "Tuliskan detail pekerjaan, target capaian, catatan metodologi, atau kendala yang sedang dihadapi...",
                )}
                className="w-full rounded-xl border border-gray-200 bg-transparent px-4 py-3 text-sm leading-relaxed outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700"
              />
            </div>

            {/* Team Assignees (especially useful for Capstone teams!) */}
            {teamMembers.length > 0 && (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300">
                  <Users className="h-3.5 w-3.5" />
                  {t("Penanggung Jawab / Anggota")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {teamMembers.map((member) => {
                    const selected = assignees.some(
                      (a) => a.email.toLowerCase() === member.email.toLowerCase(),
                    );
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => toggleAssignee(member)}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                          selected
                            ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                            : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                        }`}
                      >
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                          {getInitials(member.name)}
                        </span>
                        <span>{member.name}</span>
                        {selected && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Labels Picker */}
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300">
                <Tag className="h-3.5 w-3.5" />
                {t("Label Warna (maks. 6)")}
              </p>
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {QUICK_LABELS.map((preset) => {
                  const active = labels.some(
                    (l) => l.text.toLowerCase() === preset.text.toLowerCase(),
                  );
                  return (
                    <button
                      key={preset.text}
                      type="button"
                      onClick={() => toggleLabel(preset)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        LABEL_COLOR_CLASS[preset.color]
                      } ${active ? "ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-gray-950" : "opacity-75 hover:opacity-100"}`}
                    >
                      {active && <Check className="h-3 w-3" />}
                      {preset.text}
                    </button>
                  );
                })}
                {labels
                  .filter(
                    (l) => !QUICK_LABELS.some((p) => p.text.toLowerCase() === l.text.toLowerCase()),
                  )
                  .map((custom) => (
                    <span
                      key={custom.text}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${LABEL_COLOR_CLASS[custom.color]}`}
                    >
                      {custom.text}
                      <button
                        type="button"
                        onClick={() =>
                          setLabels((prev) => prev.filter((item) => item.text !== custom.text))
                        }
                        aria-label={t("Hapus label")}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
              </div>
              {labels.length < 6 && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={labelText}
                    onChange={(e) => setLabelText(e.target.value)}
                    maxLength={32}
                    placeholder={t("Label kustom...")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomLabel();
                      }
                    }}
                    className="w-40 rounded-lg border border-gray-200 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-gray-700"
                  />
                  <div className="flex items-center gap-1">
                    {LABEL_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setLabelColor(color)}
                        className={`h-5 w-5 rounded-full ${LABEL_COLOR_SWATCH[color]} ${
                          labelColor === color
                            ? "ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-gray-950"
                            : "opacity-70 hover:opacity-100"
                        }`}
                        aria-label={color}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={addCustomLabel}
                    disabled={!labelText.trim()}
                    className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:hover:bg-gray-800"
                  >
                    + {t("Tambah")}
                  </button>
                </div>
              )}
            </div>

            {/* Optional Attachments (Link or Pick from Riwayat — NO File Upload!) */}
            <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-900/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300">
                  <Paperclip className="h-3.5 w-3.5" />
                  {t("Lampiran Dokumen / Tautan")} ({attachments.length})
                </p>
                <div className="flex items-center gap-1.5">
                  {isStudent && (
                    <button
                      type="button"
                      onClick={() =>
                        setAttachTab((cur) => (cur === "riwayat" ? "none" : "riwayat"))
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        attachTab === "riwayat"
                          ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                          : "border-gray-200 bg-white text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                      }`}
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      {t("Pilih dari Riwayat")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAttachTab((cur) => (cur === "link" ? "none" : "link"))}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      attachTab === "link"
                        ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                    }`}
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    {t("Tempel Link")}
                  </button>
                </div>
              </div>

              <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                {t(
                  "Hemat penyimpanan: gunakan tautan Google Drive / GitHub / Overleaf atau pilih dokumen yang sudah ada di Riwayat.",
                )}
              </p>

              {/* Selected Draft Attachments */}
              {attachments.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {attachments.map((att, idx) => (
                    <div
                      key={`${att.sourceType}-${att.sourceId ?? att.url}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs dark:border-gray-700 dark:bg-gray-900"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {att.sourceType === "link" ? (
                          <Link2 className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                        ) : (
                          <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        )}
                        <span className="truncate font-medium">{att.title}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded p-1 text-gray-400 hover:text-rose-500"
                        aria-label={t("Hapus lampiran")}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Pick from Riwayat Documents */}
              {attachTab === "riwayat" && (
                <div className="mt-3 max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-gray-200 bg-white p-2 dark:border-gray-700 dark:bg-gray-950">
                  {availableDocuments.length === 0 ? (
                    <p className="py-4 text-center text-xs text-gray-500">
                      {t("Belum ada dokumen di menu Dokumen atau Riwayat Bimbingan.")}
                    </p>
                  ) : (
                    availableDocuments.map((doc) => {
                      const picked = attachments.some(
                        (a) => a.sourceType === doc.sourceType && a.sourceId === doc.sourceId,
                      );
                      return (
                        <button
                          key={`${doc.sourceType}-${doc.sourceId}`}
                          type="button"
                          onClick={() => toggleExistingDocDraft(doc)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                            picked
                              ? "bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200"
                              : "hover:bg-gray-50 dark:hover:bg-gray-900"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">{doc.title}</p>
                            <p className="truncate text-[10px] text-gray-500">
                              {doc.category} · {doc.status}
                            </p>
                          </div>
                          {picked ? (
                            <Check className="h-4 w-4 shrink-0 text-blue-600" />
                          ) : (
                            <Plus className="h-4 w-4 shrink-0 text-gray-400" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {/* Paste Link Form */}
              {attachTab === "link" && (
                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <input
                    type="text"
                    value={linkTitle}
                    onChange={(e) => setLinkTitle(e.target.value)}
                    placeholder={t("Nama dokumen / tautan")}
                    className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-950"
                  />
                  <input
                    type="url"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-950"
                  />
                  <button
                    type="button"
                    onClick={addLinkDraft}
                    disabled={!linkUrl.trim()}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {t("Lampirkan")}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-gray-200 bg-gray-50/70 px-6 py-3.5 dark:border-gray-800 dark:bg-gray-900/50">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              {t("Batal")}
            </button>
            <button
              type="submit"
              disabled={!title.trim() || submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {submitting
                ? t("Menyimpan...")
                : isStudent
                  ? t("Simpan Kartu Tugas")
                  : t("Kirim Tugas ke Papan")}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
