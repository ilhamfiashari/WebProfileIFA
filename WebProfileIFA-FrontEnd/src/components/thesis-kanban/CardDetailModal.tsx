"use client";

import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import {
  type AvailableRiwayatDocument,
  KANBAN_CATEGORIES,
  KANBAN_COLUMNS,
  type KanbanActivity,
  type KanbanAssignee,
  type KanbanAttachment,
  type KanbanCard,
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
  Activity,
  AlignLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckSquare,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  FolderOpen,
  GraduationCap,
  Link2,
  MessageSquare,
  MoveRight,
  Paperclip,
  Plus,
  Send,
  Square,
  Tag,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

const LABEL_COLORS: KanbanLabelColor[] = [
  "blue",
  "emerald",
  "amber",
  "rose",
  "violet",
  "cyan",
  "slate",
];

const PRESET_LABELS: ReadonlyArray<KanbanLabel> = [
  { text: "Penulisan", color: "blue" },
  { text: "Coding", color: "emerald" },
  { text: "UI/UX", color: "violet" },
  { text: "Pengujian", color: "amber" },
  { text: "Revisi", color: "rose" },
  { text: "Riset", color: "cyan" },
];

type SidebarPopover = "none" | "members" | "labels" | "dates" | "attachment" | "move";

interface CardDetailModalProps {
  card: KanbanCard;
  isStudent: boolean;
  teamMembers: KanbanTeamMember[];
  availableDocuments: AvailableRiwayatDocument[];
  cardActivities: KanbanActivity[];
  onClose: () => void;
  onUpdateCard: (
    cardId: string,
    patch: {
      title?: string;
      description?: string | null;
      priority?: KanbanPriority;
      category?: string;
      dueDate?: string | null;
      labels?: KanbanLabel[];
      assignees?: KanbanAssignee[];
    },
  ) => Promise<void>;
  onMoveCard: (cardId: string, targetColumn: KanbanColumnId) => Promise<void>;
  onDuplicateCard: (cardId: string) => Promise<void>;
  onDeleteCard: (cardId: string) => Promise<void>;
  onAddChecklist: (cardId: string, title: string) => Promise<void>;
  onToggleChecklist: (cardId: string, itemId: string, done: boolean) => Promise<void>;
  onDeleteChecklist: (cardId: string, itemId: string) => Promise<void>;
  onAddAttachment: (
    cardId: string,
    payload: {
      sourceType: "link" | "thesis_document" | "thesis_progress";
      sourceId?: string;
      title?: string;
      url?: string;
    },
  ) => Promise<void>;
  onDeleteAttachment: (cardId: string, attachmentId: string) => Promise<void>;
  onAddComment: (cardId: string, body: string) => Promise<void>;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function formatDueDate(value: string, locale: "id" | "en"): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateTime(value: string, locale: "id" | "en"): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function toDateInputValue(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function resolveAttachmentHref(att: KanbanAttachment, isStudent: boolean): string {
  if (att.url.startsWith("internal:progress-file:") && att.sourceId) {
    return isStudent
      ? `/api/thesis-progress/${encodeURIComponent(att.sourceId)}/file`
      : `/api/admin/thesis-students/progress/${encodeURIComponent(att.sourceId)}/file`;
  }
  return att.url;
}

export function CardDetailModal({
  card,
  isStudent,
  teamMembers,
  availableDocuments,
  cardActivities,
  onClose,
  onUpdateCard,
  onMoveCard,
  onDuplicateCard,
  onDeleteCard,
  onAddChecklist,
  onToggleChecklist,
  onDeleteChecklist,
  onAddAttachment,
  onDeleteAttachment,
  onAddComment,
}: CardDetailModalProps) {
  const t = useT();
  const locale = useLocale();

  const [titleDraft, setTitleDraft] = useState(card.title);
  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState(card.description ?? "");
  const [savingMeta, setSavingMeta] = useState(false);

  // Active Trello sidebar panel
  const [activePanel, setActivePanel] = useState<SidebarPopover>("none");
  const [dateDraft, setDateDraft] = useState(toDateInputValue(card.dueDate));
  const [labelText, setLabelText] = useState("");
  const [labelColor, setLabelColor] = useState<KanbanLabelColor>("blue");
  const [memberSearch, setMemberSearch] = useState("");

  // Attachment panel state
  const [attachMode, setAttachMode] = useState<"riwayat" | "link">(isStudent ? "riwayat" : "link");
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [attaching, setAttaching] = useState(false);

  // Checklist & Comment
  const [checklistInput, setChecklistInput] = useState("");
  const [addingChecklist, setAddingChecklist] = useState(false);
  const [commentInput, setCommentInput] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const [showActivityDetails, setShowActivityDetails] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const checklistInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitleDraft(card.title);
    setDescDraft(card.description ?? "");
    setDateDraft(toDateInputValue(card.dueDate));
    setConfirmDelete(false);
  }, [card.title, card.description, card.dueDate]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const currentColMeta = KANBAN_COLUMNS.find((c) => c.id === card.column) ?? KANBAN_COLUMNS[0];
  const currentColLabel = locale === "en" ? currentColMeta.labelEn : currentColMeta.labelId;
  const overdue = card.column !== "done" && Boolean(card.overdue);

  const doneChecklist = card.checklists.filter((i) => i.done).length;
  const checklistPercent =
    card.checklists.length > 0 ? Math.round((doneChecklist / card.checklists.length) * 100) : 0;

  const commitTitle = async () => {
    if (!isStudent) return;
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === card.title) {
      setTitleDraft(card.title);
      return;
    }
    setSavingMeta(true);
    try {
      await onUpdateCard(card.id, { title: trimmed });
    } finally {
      setSavingMeta(false);
    }
  };

  const commitDescription = async () => {
    if (!isStudent) return;
    setSavingMeta(true);
    try {
      await onUpdateCard(card.id, { description: descDraft.trim() || null });
      setEditingDesc(false);
    } finally {
      setSavingMeta(false);
    }
  };

  const toggleAssignee = async (member: KanbanTeamMember) => {
    if (!isStudent) return;
    const email = member.email.toLowerCase();
    const exists = card.assignees.some((a) => a.email.toLowerCase() === email);
    const next: KanbanAssignee[] = exists
      ? card.assignees.filter((a) => a.email.toLowerCase() !== email)
      : [...card.assignees, { email, name: member.name, nim: member.nim }];
    await onUpdateCard(card.id, { assignees: next });
  };

  const toggleLabel = async (target: KanbanLabel) => {
    if (!isStudent) return;
    const exists = card.labels.some((l) => l.text.toLowerCase() === target.text.toLowerCase());
    const next = exists
      ? card.labels.filter((l) => l.text.toLowerCase() !== target.text.toLowerCase())
      : card.labels.length < 6
        ? [...card.labels, target]
        : card.labels;
    await onUpdateCard(card.id, { labels: next });
  };

  const addCustomLabel = async () => {
    if (!isStudent) return;
    const trimmed = labelText.trim();
    if (!trimmed || card.labels.length >= 6) return;
    if (card.labels.some((l) => l.text.toLowerCase() === trimmed.toLowerCase())) {
      setLabelText("");
      return;
    }
    await onUpdateCard(card.id, {
      labels: [...card.labels, { text: trimmed.slice(0, 32), color: labelColor }],
    });
    setLabelText("");
  };

  const saveDueDate = async (nextVal: string | null) => {
    if (!isStudent) return;
    await onUpdateCard(card.id, { dueDate: nextVal });
    setActivePanel("none");
  };

  const handleAttachLink = async () => {
    if (!linkUrl.trim() || attaching) return;
    setAttaching(true);
    try {
      await onAddAttachment(card.id, {
        sourceType: "link",
        title: linkTitle.trim() || undefined,
        url: linkUrl.trim(),
      });
      setLinkTitle("");
      setLinkUrl("");
      setActivePanel("none");
    } finally {
      setAttaching(false);
    }
  };

  const handleAttachExistingDoc = async (doc: AvailableRiwayatDocument) => {
    if (attaching) return;
    setAttaching(true);
    try {
      await onAddAttachment(card.id, {
        sourceType: doc.sourceType,
        sourceId: doc.sourceId,
        title: doc.title,
      });
    } finally {
      setAttaching(false);
    }
  };

  const handleAddChecklistSubmit = async () => {
    const trimmed = checklistInput.trim();
    if (!trimmed || addingChecklist) return;
    setAddingChecklist(true);
    try {
      await onAddChecklist(card.id, trimmed);
      setChecklistInput("");
    } finally {
      setAddingChecklist(false);
    }
  };

  const handleAddCommentSubmit = async () => {
    const trimmed = commentInput.trim();
    if (!trimmed || sendingComment) return;
    setSendingComment(true);
    try {
      await onAddComment(card.id, trimmed);
      setCommentInput("");
    } finally {
      setSendingComment(false);
    }
  };

  const filteredMembers = teamMembers.filter((m) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      (m.nim ?? "").toLowerCase().includes(q)
    );
  });

  // Legacy referenceLink display if not yet in attachments list
  const hasLegacyRefLink =
    Boolean(card.referenceLink) && !card.attachments.some((a) => a.url === card.referenceLink);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5">
      <button
        type="button"
        aria-label={t("Tutup detail kartu")}
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-xs"
      />
      <dialog
        open
        aria-modal="true"
        aria-label={card.title}
        className="relative z-10 m-0 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-[#f8f9fb] p-0 text-inherit shadow-2xl dark:border-gray-800 dark:bg-gray-950"
      >
        {/* Top Header Bar (Trello style) */}
        <div className="flex items-start justify-between gap-4 border-b border-gray-200/80 bg-white px-6 py-4 dark:border-gray-800 dark:bg-gray-900/70">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <CreditCard className="mt-1 h-5 w-5 shrink-0 text-gray-500 dark:text-gray-400" />
            <div className="min-w-0 flex-1">
              {isStudent ? (
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={() => void commitTitle()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.currentTarget.blur();
                    }
                  }}
                  aria-label={t("Judul kartu")}
                  className="w-full rounded-lg border border-transparent bg-transparent px-1.5 py-0.5 text-lg font-bold text-gray-900 outline-none transition hover:border-gray-200 focus:border-blue-500 focus:bg-white dark:text-white dark:hover:border-gray-700 dark:focus:bg-gray-900"
                />
              ) : (
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">{card.title}</h2>
              )}
              <div className="mt-1 flex flex-wrap items-center gap-2 px-1.5 text-xs text-gray-500 dark:text-gray-400">
                <span>{t("di daftar")}</span>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-gray-100 px-2 py-0.5 font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-200">
                  <span className={`h-2 w-2 rounded-full ${currentColMeta.dotClass}`} />
                  {currentColLabel}
                </span>
                {card.createdByRole === "admin" && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    <GraduationCap className="h-3 w-3" />
                    {t("Tugas dari Dosen")}
                  </span>
                )}
                {savingMeta && <span className="text-blue-600">{t("Menyimpan...")}</span>}
              </div>
            </div>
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

        {/* 2-Column Trello Content Grid */}
        <div className="grid flex-1 overflow-y-auto lg:grid-cols-[1fr_260px]">
          {/* LEFT MAIN COLUMN (~68%) */}
          <div className="space-y-6 p-6">
            {/* Dosen Quick Review Action Banner */}
            {!isStudent && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-4 py-3 dark:border-indigo-900/60 dark:bg-indigo-950/30">
                <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                  {t("Aksi Review Dosen:")}
                </span>
                <div className="flex flex-wrap gap-2">
                  {card.column !== "revision" && (
                    <button
                      type="button"
                      onClick={() => void onMoveCard(card.id, "revision")}
                      className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                    >
                      {t("Tandai Perlu Revisi")}
                    </button>
                  )}
                  {card.column !== "done" && (
                    <button
                      type="button"
                      onClick={() => void onMoveCard(card.id, "done")}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      {t("Setujui & Tandai Selesai")}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Top Trello Metadata Strip: Members, Labels, Due Date, Bab & Priority */}
            <div className="flex flex-wrap gap-5">
              {/* Members */}
              {card.assignees.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    {t("Anggota")}
                  </p>
                  <div className="flex items-center gap-1.5">
                    {card.assignees.map((assignee) => (
                      <span
                        key={assignee.email}
                        title={`${assignee.name} (${assignee.email})`}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white ring-2 ring-white dark:ring-gray-950"
                      >
                        {getInitials(assignee.name)}
                      </span>
                    ))}
                    {isStudent && (
                      <button
                        type="button"
                        onClick={() =>
                          setActivePanel((p) => (p === "members" ? "none" : "members"))
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-200/80 text-gray-600 hover:bg-gray-300 dark:bg-gray-800 dark:text-gray-300"
                        title={t("Atur anggota")}
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Labels */}
              {card.labels.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    {t("Label")}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {card.labels.map((lbl) => (
                      <span
                        key={lbl.text}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${LABEL_COLOR_CLASS[lbl.color]}`}
                      >
                        {lbl.text}
                      </span>
                    ))}
                    {isStudent && (
                      <button
                        type="button"
                        onClick={() => setActivePanel((p) => (p === "labels" ? "none" : "labels"))}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-200/80 text-gray-600 hover:bg-gray-300 dark:bg-gray-800 dark:text-gray-300"
                        title={t("Tambah label")}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Due Date */}
              {card.dueDate && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    {t("Tenggat Waktu")}
                  </p>
                  <button
                    type="button"
                    disabled={!isStudent}
                    onClick={() => setActivePanel((p) => (p === "dates" ? "none" : "dates"))}
                    className="inline-flex items-center gap-2 rounded-lg bg-gray-200/70 px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-200 disabled:cursor-default dark:bg-gray-800 dark:text-gray-100"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDueDate(card.dueDate, locale)}
                    {card.column === "done" ? (
                      <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {t("Selesai")}
                      </span>
                    ) : overdue ? (
                      <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {t("Terlambat")}
                      </span>
                    ) : null}
                  </button>
                </div>
              )}

              {/* Bab & Priority */}
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  {t("Bab & Prioritas")}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {isStudent ? (
                    <>
                      <select
                        value={card.category}
                        onChange={(e) => void onUpdateCard(card.id, { category: e.target.value })}
                        aria-label={t("Bab atau tahap")}
                        className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                      >
                        {KANBAN_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                      <select
                        value={card.priority}
                        onChange={(e) =>
                          void onUpdateCard(card.id, {
                            priority: e.target.value as KanbanPriority,
                          })
                        }
                        aria-label={t("Prioritas")}
                        className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                      >
                        {(Object.keys(PRIORITY_META) as KanbanPriority[]).map((p) => (
                          <option key={p} value={p}>
                            {locale === "en" ? PRIORITY_META[p].labelEn : PRIORITY_META[p].labelId}
                          </option>
                        ))}
                      </select>
                    </>
                  ) : (
                    <>
                      <span className="rounded-lg bg-gray-200/80 px-2.5 py-1 text-xs font-medium text-gray-800 dark:bg-gray-800 dark:text-gray-200">
                        {card.category}
                      </span>
                      <span
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${PRIORITY_META[card.priority].className}`}
                      >
                        {locale === "en"
                          ? PRIORITY_META[card.priority].labelEn
                          : PRIORITY_META[card.priority].labelId}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* DESCRIPTION SECTION */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
                  <AlignLeft className="h-4 w-4 text-gray-500" />
                  {t("Deskripsi")}
                </h3>
                {isStudent && !editingDesc && (
                  <button
                    type="button"
                    onClick={() => setEditingDesc(true)}
                    className="rounded-lg bg-gray-200/80 px-3 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                  >
                    {t("Edit")}
                  </button>
                )}
              </div>

              {isStudent && editingDesc ? (
                <div className="space-y-2.5">
                  <textarea
                    rows={5}
                    value={descDraft}
                    onChange={(e) => setDescDraft(e.target.value)}
                    maxLength={4000}
                    placeholder={t("Tambahkan deskripsi rinci, catatan target, atau kendala...")}
                    className="w-full rounded-xl border border-blue-400 bg-white p-3.5 text-sm leading-relaxed text-gray-800 outline-none ring-2 ring-blue-500/20 dark:bg-gray-900 dark:text-gray-100"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={savingMeta}
                      onClick={() => void commitDescription()}
                      className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {t("Simpan")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDescDraft(card.description ?? "");
                        setEditingDesc(false);
                      }}
                      className="rounded-lg px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-200/70 dark:text-gray-300 dark:hover:bg-gray-800"
                    >
                      {t("Batal")}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!isStudent}
                  onClick={() => isStudent && setEditingDesc(true)}
                  className="block w-full rounded-xl border border-gray-200/80 bg-white px-4 py-3.5 text-left text-sm leading-relaxed text-gray-700 transition hover:border-gray-300 disabled:cursor-default dark:border-gray-800 dark:bg-gray-900/70 dark:text-gray-300"
                >
                  {card.description ? (
                    <span className="whitespace-pre-wrap">{card.description}</span>
                  ) : (
                    <span className="text-gray-400">
                      {isStudent
                        ? t("Klik di sini untuk menambahkan deskripsi tugas yang lebih lengkap...")
                        : t("Belum ada deskripsi pada kartu ini.")}
                    </span>
                  )}
                </button>
              )}
            </section>

            {/* ATTACHMENTS SECTION (Links + Existing Riwayat Docs — NO disk upload!) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
                  <Paperclip className="h-4 w-4 text-gray-500" />
                  {t("Lampiran Dokumen & Tautan")} (
                  {card.attachments.length + (hasLegacyRefLink ? 1 : 0)})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setActivePanel((p) => (p === "attachment" ? "none" : "attachment"))
                  }
                  className="rounded-lg bg-gray-200/80 px-3 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                >
                  + {t("Tambah Lampiran")}
                </button>
              </div>

              {card.attachments.length === 0 && !hasLegacyRefLink ? (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {t(
                    "Belum ada lampiran. Anda dapat menempelkan tautan (Google Drive/GitHub) atau memilih dokumen yang sudah diunggah di Riwayat tanpa menambah beban disk.",
                  )}
                </p>
              ) : (
                <div className="space-y-2">
                  {hasLegacyRefLink && card.referenceLink && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-900/70">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                          <Link2 className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                            {t("Tautan Referensi")}
                          </p>
                          <p className="truncate text-xs text-gray-500">{card.referenceLink}</p>
                        </div>
                      </div>
                      <a
                        href={card.referenceLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:border-gray-700 dark:text-blue-400"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {t("Buka")}
                      </a>
                    </div>
                  )}

                  {card.attachments.map((att) => {
                    const href = resolveAttachmentHref(att, isStudent);
                    const isFromRiwayat = att.sourceType !== "link";
                    return (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-3 transition hover:border-gray-300 dark:border-gray-800 dark:bg-gray-900/70"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                              isFromRiwayat
                                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                                : "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400"
                            }`}
                          >
                            {isFromRiwayat ? (
                              <FileText className="h-4 w-4" />
                            ) : (
                              <Link2 className="h-4 w-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                                {att.title}
                              </p>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  isFromRiwayat
                                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                    : "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                                }`}
                              >
                                {att.category ||
                                  (isFromRiwayat ? t("Dokumen Riwayat") : t("Tautan"))}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-gray-500 dark:text-gray-400">
                              {t("Ditambahkan oleh {name}", { name: att.addedByName })} ·{" "}
                              {formatDateTime(att.createdAt, locale)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:border-gray-700 dark:text-blue-400 dark:hover:bg-blue-950/40"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            {t("Buka")}
                          </a>
                          {isStudent && (
                            <button
                              type="button"
                              onClick={() => void onDeleteAttachment(card.id, att.id)}
                              className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                              title={t("Hapus lampiran")}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* CHECKLIST SECTION */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
                  <CheckSquare className="h-4 w-4 text-gray-500" />
                  {t("Checklist Sub-tugas")}
                </h3>
                {card.checklists.length > 0 && (
                  <span className="text-xs font-bold text-gray-600 dark:text-gray-300">
                    {checklistPercent}% ({doneChecklist}/{card.checklists.length})
                  </span>
                )}
              </div>

              {card.checklists.length > 0 && (
                <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      checklistPercent === 100 ? "bg-emerald-500" : "bg-blue-500"
                    }`}
                    style={{ width: `${checklistPercent}%` }}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                {card.checklists.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-gray-200/80 bg-white px-3.5 py-2.5 dark:border-gray-800 dark:bg-gray-900/70"
                  >
                    <button
                      type="button"
                      disabled={!isStudent}
                      onClick={() => void onToggleChecklist(card.id, item.id, !item.done)}
                      className="flex flex-1 items-center gap-2.5 text-left text-sm disabled:cursor-default"
                    >
                      {item.done ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-gray-400" />
                      )}
                      <span
                        className={
                          item.done
                            ? "text-gray-400 line-through dark:text-gray-500"
                            : "text-gray-800 dark:text-gray-200"
                        }
                      >
                        {item.title}
                      </span>
                    </button>
                    {isStudent && (
                      <button
                        type="button"
                        onClick={() => void onDeleteChecklist(card.id, item.id)}
                        className="rounded p-1 text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        aria-label={t("Hapus sub-tugas")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {isStudent && (
                <div className="flex items-center gap-2">
                  <input
                    ref={checklistInputRef}
                    type="text"
                    value={checklistInput}
                    onChange={(e) => setChecklistInput(e.target.value)}
                    maxLength={200}
                    placeholder={t("Tambahkan item checklist...")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleAddChecklistSubmit();
                      }
                    }}
                    className="flex-1 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-900"
                  />
                  <button
                    type="button"
                    disabled={!checklistInput.trim() || addingChecklist}
                    onClick={() => void handleAddChecklistSubmit()}
                    className="rounded-xl bg-gray-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-700"
                  >
                    + {t("Tambah")}
                  </button>
                </div>
              )}
            </section>

            {/* ACTIVITY & COMMENTS SECTION */}
            <section className="space-y-3 border-t border-gray-200 pt-5 dark:border-gray-800">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
                  <Activity className="h-4 w-4 text-gray-500" />
                  {t("Aktivitas & Diskusi")}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowActivityDetails((v) => !v)}
                  className="rounded-lg bg-gray-200/80 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                >
                  {showActivityDetails ? t("Sembunyikan detail") : t("Tampilkan detail")}
                </button>
              </div>

              {/* Comment Composer */}
              <div className="flex items-start gap-2.5">
                <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                  {isStudent ? <User className="h-4 w-4" /> : <GraduationCap className="h-4 w-4" />}
                </span>
                <div className="flex-1 space-y-2">
                  <textarea
                    rows={2}
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    maxLength={2000}
                    placeholder={
                      isStudent
                        ? t("Tulis komentar, update progres, atau pertanyaan untuk dosen...")
                        : t("Tulis masukan review atau arahan untuk mahasiswa...")
                    }
                    className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-900"
                  />
                  {commentInput.trim() && (
                    <button
                      type="button"
                      disabled={sendingComment}
                      onClick={() => void handleAddCommentSubmit()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {sendingComment ? t("Mengirim...") : t("Kirim Komentar")}
                    </button>
                  )}
                </div>
              </div>

              {/* Comments List */}
              <div className="space-y-2.5">
                {card.comments.map((comment) => (
                  <div key={comment.id} className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                        comment.authorRole === "admin" ? "bg-indigo-600" : "bg-sky-600"
                      }`}
                    >
                      {getInitials(comment.authorName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-gray-900 dark:text-white">
                          {comment.authorName}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            comment.authorRole === "admin"
                              ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                              : "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                          }`}
                        >
                          {comment.authorRole === "admin" ? t("Dosen") : t("Mahasiswa")}
                        </span>
                        <span className="text-[11px] text-gray-400">
                          {formatDateTime(comment.createdAt, locale)}
                        </span>
                      </div>
                      <div className="mt-1 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 shadow-2xs dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200">
                        <p className="whitespace-pre-wrap">{comment.body}</p>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Card Activity Details (Trello "Show details") */}
                {showActivityDetails &&
                  cardActivities.map((act) => (
                    <div
                      key={act.id}
                      className="flex items-start gap-2.5 pl-1 text-xs text-gray-500 dark:text-gray-400"
                    >
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-200 text-[10px] font-bold text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                        {getInitials(act.actorName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p>
                          <span className="font-semibold text-gray-800 dark:text-gray-200">
                            {act.actorName}
                          </span>{" "}
                          {act.detail || act.action}
                        </p>
                        <p className="mt-0.5 text-[10px] text-gray-400">
                          {formatDateTime(act.createdAt, locale)}
                        </p>
                      </div>
                    </div>
                  ))}

                {card.comments.length === 0 &&
                  (!showActivityDetails || cardActivities.length === 0) && (
                    <p className="flex items-center gap-1.5 text-xs text-gray-400">
                      <MessageSquare className="h-3.5 w-3.5" />
                      {t("Belum ada komentar pada kartu ini.")}
                    </p>
                  )}
              </div>
            </section>
          </div>

          {/* RIGHT TRELLO SIDEBAR (~32%) */}
          <aside className="space-y-5 border-t border-gray-200 bg-gray-100/70 p-4 dark:border-gray-800 dark:bg-gray-900/50 lg:border-l lg:border-t-0">
            {/* Add to Card */}
            <div className="space-y-2">
              <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                {t("Tambahkan ke kartu")}
              </p>

              {/* Members Button + Popover */}
              {isStudent && (
                <div>
                  <button
                    type="button"
                    onClick={() => setActivePanel((p) => (p === "members" ? "none" : "members"))}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${
                      activePanel === "members"
                        ? "bg-blue-600 text-white"
                        : "bg-gray-200/80 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    {t("Anggota")}
                  </button>
                  {activePanel === "members" && (
                    <div className="mt-2 space-y-2 rounded-xl border border-gray-200 bg-white p-3 shadow-lg dark:border-gray-700 dark:bg-gray-950">
                      <input
                        type="text"
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder={t("Cari anggota papan...")}
                        className="w-full rounded-lg border border-gray-200 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-gray-700"
                      />
                      <div className="max-h-40 space-y-1 overflow-y-auto">
                        {filteredMembers.map((m) => {
                          const assigned = card.assignees.some(
                            (a) => a.email.toLowerCase() === m.email.toLowerCase(),
                          );
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => void toggleAssignee(m)}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition ${
                                assigned
                                  ? "bg-blue-50 font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                                  : "hover:bg-gray-100 dark:hover:bg-gray-800"
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                                  {getInitials(m.name)}
                                </span>
                                <span className="truncate">{m.name}</span>
                              </span>
                              {assigned && <Check className="h-3.5 w-3.5 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Labels Button + Popover */}
              {isStudent && (
                <div>
                  <button
                    type="button"
                    onClick={() => setActivePanel((p) => (p === "labels" ? "none" : "labels"))}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${
                      activePanel === "labels"
                        ? "bg-blue-600 text-white"
                        : "bg-gray-200/80 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                    }`}
                  >
                    <Tag className="h-3.5 w-3.5" />
                    {t("Label")}
                  </button>
                  {activePanel === "labels" && (
                    <div className="mt-2 space-y-2.5 rounded-xl border border-gray-200 bg-white p-3 shadow-lg dark:border-gray-700 dark:bg-gray-950">
                      <div className="space-y-1">
                        {PRESET_LABELS.map((preset) => {
                          const active = card.labels.some(
                            (l) => l.text.toLowerCase() === preset.text.toLowerCase(),
                          );
                          return (
                            <button
                              key={preset.text}
                              type="button"
                              onClick={() => void toggleLabel(preset)}
                              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold ${LABEL_COLOR_CLASS[preset.color]}`}
                            >
                              <span>{preset.text}</span>
                              {active && <Check className="h-3.5 w-3.5" />}
                            </button>
                          );
                        })}
                      </div>
                      <div className="space-y-1.5 border-t border-gray-100 pt-2 dark:border-gray-800">
                        <input
                          type="text"
                          value={labelText}
                          onChange={(e) => setLabelText(e.target.value)}
                          maxLength={32}
                          placeholder={t("Buat label baru...")}
                          className="w-full rounded-lg border border-gray-200 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-gray-700"
                        />
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1">
                            {LABEL_COLORS.map((color) => (
                              <button
                                key={color}
                                type="button"
                                onClick={() => setLabelColor(color)}
                                className={`h-4 w-4 rounded-full ${LABEL_COLOR_SWATCH[color]} ${
                                  labelColor === color
                                    ? "ring-2 ring-blue-500 ring-offset-1"
                                    : "opacity-70"
                                }`}
                                aria-label={color}
                              />
                            ))}
                          </div>
                          <button
                            type="button"
                            disabled={!labelText.trim()}
                            onClick={() => void addCustomLabel()}
                            className="rounded-md bg-blue-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Checklist Focus Button */}
              {isStudent && (
                <button
                  type="button"
                  onClick={() => {
                    checklistInputRef.current?.focus();
                    checklistInputRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "center",
                    });
                  }}
                  className="flex w-full items-center gap-2 rounded-lg bg-gray-200/80 px-3 py-2 text-left text-xs font-semibold text-gray-700 transition hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                >
                  <CheckSquare className="h-3.5 w-3.5" />
                  {t("Checklist")}
                </button>
              )}

              {/* Dates Button + Popover */}
              {isStudent && (
                <div>
                  <button
                    type="button"
                    onClick={() => setActivePanel((p) => (p === "dates" ? "none" : "dates"))}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${
                      activePanel === "dates"
                        ? "bg-blue-600 text-white"
                        : "bg-gray-200/80 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    {t("Tanggal")}
                  </button>
                  {activePanel === "dates" && (
                    <div className="mt-2 space-y-2 rounded-xl border border-gray-200 bg-white p-3 shadow-lg dark:border-gray-700 dark:bg-gray-950">
                      <input
                        type="date"
                        value={dateDraft}
                        onChange={(e) => setDateDraft(e.target.value)}
                        className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs dark:border-gray-700 dark:bg-gray-900"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => void saveDueDate(dateDraft || null)}
                          className="flex-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          {t("Simpan")}
                        </button>
                        {card.dueDate && (
                          <button
                            type="button"
                            onClick={() => void saveDueDate(null)}
                            className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-gray-700"
                          >
                            {t("Hapus")}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Attachment Button + 2-Tab Popover (Riwayat Docs OR External Link — ZERO Disk Upload!) */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setActivePanel((p) => (p === "attachment" ? "none" : "attachment"))
                  }
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${
                    activePanel === "attachment"
                      ? "bg-blue-600 text-white"
                      : "bg-gray-200/80 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                  }`}
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  {t("Lampiran")}
                </button>

                {activePanel === "attachment" && (
                  <div className="mt-2 space-y-2.5 rounded-xl border border-gray-200 bg-white p-3 shadow-lg dark:border-gray-700 dark:bg-gray-950">
                    {isStudent && (
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-gray-100 p-1 dark:bg-gray-900">
                        <button
                          type="button"
                          onClick={() => setAttachMode("riwayat")}
                          className={`flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold ${
                            attachMode === "riwayat"
                              ? "bg-white text-blue-600 shadow-2xs dark:bg-gray-800 dark:text-blue-400"
                              : "text-gray-600 dark:text-gray-400"
                          }`}
                        >
                          <FolderOpen className="h-3 w-3" />
                          {t("Riwayat")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAttachMode("link")}
                          className={`flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold ${
                            attachMode === "link"
                              ? "bg-white text-blue-600 shadow-2xs dark:bg-gray-800 dark:text-blue-400"
                              : "text-gray-600 dark:text-gray-400"
                          }`}
                        >
                          <Link2 className="h-3 w-3" />
                          {t("Link")}
                        </button>
                      </div>
                    )}

                    {attachMode === "riwayat" && isStudent ? (
                      <div className="space-y-1.5">
                        <p className="text-[10px] leading-snug text-gray-500">
                          {t(
                            "Pilih dokumen yang sudah ada di menu Dokumen / Riwayat (tanpa unggah ulang).",
                          )}
                        </p>
                        <div className="max-h-44 space-y-1 overflow-y-auto">
                          {availableDocuments.length === 0 ? (
                            <p className="py-3 text-center text-[11px] text-gray-400">
                              {t("Belum ada dokumen di Riwayat.")}
                            </p>
                          ) : (
                            availableDocuments.map((doc) => {
                              const already = card.attachments.some(
                                (a) =>
                                  a.sourceType === doc.sourceType && a.sourceId === doc.sourceId,
                              );
                              return (
                                <button
                                  key={`${doc.sourceType}-${doc.sourceId}`}
                                  type="button"
                                  disabled={already || attaching}
                                  onClick={() => void handleAttachExistingDoc(doc)}
                                  className="flex w-full items-center justify-between gap-1.5 rounded-lg border border-gray-100 px-2 py-1.5 text-left text-[11px] hover:bg-blue-50 disabled:opacity-50 dark:border-gray-800 dark:hover:bg-blue-950/30"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-gray-800 dark:text-gray-200">
                                      {doc.title}
                                    </p>
                                    <p className="truncate text-[10px] text-gray-500">
                                      {doc.category}
                                    </p>
                                  </div>
                                  {already ? (
                                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                  ) : (
                                    <Plus className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                                  )}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={linkTitle}
                          onChange={(e) => setLinkTitle(e.target.value)}
                          placeholder={t("Judul tautan (opsional)")}
                          className="w-full rounded-lg border border-gray-200 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-gray-700"
                        />
                        <input
                          type="url"
                          value={linkUrl}
                          onChange={(e) => setLinkUrl(e.target.value)}
                          placeholder="https://drive.google.com/..."
                          className="w-full rounded-lg border border-gray-200 bg-transparent px-2.5 py-1.5 text-xs outline-none focus:border-blue-500 dark:border-gray-700"
                        />
                        <button
                          type="button"
                          disabled={!linkUrl.trim() || attaching}
                          onClick={() => void handleAttachLink()}
                          className="w-full rounded-lg bg-blue-600 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {attaching ? t("Menyimpan...") : t("Lampirkan Tautan")}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Actions Section (Trello "Actions") */}
            <div className="space-y-2 border-t border-gray-200 pt-4 dark:border-gray-800">
              <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                {t("Tindakan")}
              </p>

              {/* Move */}
              <div>
                <button
                  type="button"
                  onClick={() => setActivePanel((p) => (p === "move" ? "none" : "move"))}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${
                    activePanel === "move"
                      ? "bg-blue-600 text-white"
                      : "bg-gray-200/80 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                  }`}
                >
                  <MoveRight className="h-3.5 w-3.5" />
                  {t("Pindahkan")}
                </button>
                {activePanel === "move" && (
                  <div className="mt-2 space-y-1 rounded-xl border border-gray-200 bg-white p-2 shadow-lg dark:border-gray-700 dark:bg-gray-950">
                    {KANBAN_COLUMNS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        disabled={c.id === card.column}
                        onClick={() => {
                          void onMoveCard(card.id, c.id);
                          setActivePanel("none");
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium hover:bg-blue-50 disabled:opacity-40 dark:hover:bg-blue-950/40"
                      >
                        <span className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${c.dotClass}`} />
                          {locale === "en" ? c.labelEn : c.labelId}
                        </span>
                        {c.id !== card.column && <ArrowRight className="h-3 w-3 text-gray-400" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Duplicate Card */}
              {isStudent && (
                <button
                  type="button"
                  onClick={() => void onDuplicateCard(card.id)}
                  className="flex w-full items-center gap-2 rounded-lg bg-gray-200/80 px-3 py-2 text-left text-xs font-semibold text-gray-700 transition hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {t("Salin Kartu")}
                </button>
              )}

              {/* Delete Card */}
              {isStudent &&
                (confirmDelete ? (
                  <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 dark:border-rose-900/60 dark:bg-rose-950/40">
                    <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-200">
                      {t("Hapus kartu ini permanen?")}
                    </p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void onDeleteCard(card.id)}
                        className="flex-1 rounded-lg bg-rose-600 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        {t("Ya, Hapus")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                      >
                        {t("Batal")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="flex w-full items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-950/70"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t("Hapus Kartu")}
                  </button>
                ))}
            </div>
          </aside>
        </div>
      </dialog>
    </div>
  );
}
