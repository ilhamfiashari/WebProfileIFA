"use client";

import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import {
  KANBAN_CATEGORIES,
  KANBAN_COLUMNS,
  type KanbanActivity,
  type KanbanAssignee,
  type KanbanBoardResponse,
  type KanbanCard,
  type KanbanColumnId,
  type KanbanLabel,
  type KanbanPriority,
  LABEL_COLOR_CLASS,
  PRIORITY_META,
} from "@/lib/thesis-kanban-types";
import {
  AlertCircle,
  AlignLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Filter,
  GraduationCap,
  GripVertical,
  History,
  KanbanSquare,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CapstoneTeamModal } from "./CapstoneTeamModal";
import { CardDetailModal } from "./CardDetailModal";
import { CreateCardModal, type CreateCardSubmitPayload } from "./CreateCardModal";

interface ThesisKanbanBoardProps {
  mode: "student" | "admin";
  apiBase: string;
  initialBoard: KanbanBoardResponse;
  onBoardUpdated?: (board: KanbanBoardResponse) => void;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function recomputeStats(cards: KanbanCard[]): KanbanBoardResponse["stats"] {
  const byColumn: Record<KanbanColumnId, number> = {
    backlog: 0,
    in_progress: 0,
    review: 0,
    revision: 0,
    done: 0,
  };
  let overdueCount = 0;
  const now = Date.now();
  for (const card of cards) {
    byColumn[card.column] = (byColumn[card.column] ?? 0) + 1;
    if (card.column !== "done" && card.dueDate && new Date(card.dueDate).getTime() < now) {
      overdueCount += 1;
    }
  }
  const total = cards.length;
  const donePercent = total > 0 ? Math.round((byColumn.done / total) * 100) : 0;
  return { total, byColumn, donePercent, overdueCount };
}

function isCardOverdue(card: KanbanCard): boolean {
  if (card.column === "done" || !card.dueDate) return false;
  return new Date(card.dueDate).getTime() < Date.now();
}

function formatDueDate(value: string, locale: "id" | "en"): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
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

function columnLabel(colId: string | null, locale: "id" | "en"): string {
  const found = KANBAN_COLUMNS.find((c) => c.id === colId);
  if (!found) return colId ?? "";
  return locale === "en" ? found.labelEn : found.labelId;
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) return data.message.join(", ");
    if (typeof data.message === "string" && data.message.trim()) return data.message;
  } catch {
    // ignore JSON parse errors
  }
  return fallback;
}

export function ThesisKanbanBoard({
  mode,
  apiBase,
  initialBoard,
  onBoardUpdated,
}: ThesisKanbanBoardProps) {
  const t = useT();
  const locale = useLocale();
  const isStudent = mode === "student";

  const [board, setBoard] = useState<KanbanBoardResponse>(initialBoard);
  const [activeOwnerId, setActiveOwnerId] = useState<string | null>(
    isStudent ? initialBoard.student.id : null,
  );
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<KanbanPriority | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showActivities, setShowActivities] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  // Drag-and-drop state
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    column: KanbanColumnId;
    index: number;
  } | null>(null);

  // Modals
  const [createModalColumn, setCreateModalColumn] = useState<KanbanColumnId | null>(null);
  const [creatingCard, setCreatingCard] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [showTeamModal, setShowTeamModal] = useState(false);

  const onBoardUpdatedRef = useRef(onBoardUpdated);
  useEffect(() => {
    onBoardUpdatedRef.current = onBoardUpdated;
  }, [onBoardUpdated]);

  // Sync if parent switches student (admin monitor)
  useEffect(() => {
    setBoard(initialBoard);
    if (isStudent) setActiveOwnerId(initialBoard.student.id);
    setSelectedCardId(null);
    setCreateModalColumn(null);
    setNotice(null);
  }, [initialBoard, isStudent]);

  const showNotice = useCallback((tone: "error" | "success", text: string) => {
    setNotice({ tone, text });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const ownerQuery = useMemo(() => {
    if (!isStudent || !activeOwnerId || activeOwnerId === board.currentUser?.id) return "";
    return `?ownerId=${encodeURIComponent(activeOwnerId)}`;
  }, [isStudent, activeOwnerId, board.currentUser?.id]);

  const buildUrl = useCallback(
    (subpath: string, explicitOwnerId?: string | null) => {
      if (!isStudent) return `${apiBase}${subpath}`;
      const oid = explicitOwnerId !== undefined ? explicitOwnerId : activeOwnerId;
      const qs = oid && oid !== board.currentUser?.id ? `?ownerId=${encodeURIComponent(oid)}` : "";
      return `${apiBase}${subpath}${qs}`;
    },
    [apiBase, isStudent, activeOwnerId, board.currentUser?.id],
  );

  const refreshBoard = useCallback(
    async (silent = false, targetOwnerId?: string | null) => {
      if (!silent) setRefreshing(true);
      try {
        const res = await fetch(buildUrl("", targetOwnerId), { cache: "no-store" });
        if (!res.ok) {
          throw new Error(await readErrorMessage(res, t("Gagal memuat ulang papan tugas.")));
        }
        const next = (await res.json()) as KanbanBoardResponse;
        setBoard(next);
        if (isStudent) setActiveOwnerId(next.student.id);
        onBoardUpdatedRef.current?.(next);
      } catch (err) {
        if (!silent) {
          showNotice(
            "error",
            err instanceof Error ? err.message : t("Gagal memuat ulang papan tugas."),
          );
        }
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [buildUrl, isStudent, showNotice, t],
  );

  const selectedCard = useMemo(
    () => board.cards.find((c) => c.id === selectedCardId) ?? null,
    [board.cards, selectedCardId],
  );

  const selectedCardActivities = useMemo(
    () =>
      selectedCard ? board.activities.filter((a) => a.cardId === selectedCard.id).slice(0, 20) : [],
    [board.activities, selectedCard],
  );

  // Filter cards
  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return board.cards.filter((card) => {
      if (priorityFilter !== "all" && card.priority !== priorityFilter) return false;
      if (categoryFilter !== "all" && card.category !== categoryFilter) return false;
      if (onlyOverdue && !isCardOverdue(card)) return false;
      if (q) {
        const inTitle = card.title.toLowerCase().includes(q);
        const inDesc = (card.description ?? "").toLowerCase().includes(q);
        const inCat = card.category.toLowerCase().includes(q);
        const inLabels = card.labels.some((l) => l.text.toLowerCase().includes(q));
        const inAssignees = (card.assignees ?? []).some((a) => a.name.toLowerCase().includes(q));
        if (!inTitle && !inDesc && !inCat && !inLabels && !inAssignees) return false;
      }
      return true;
    });
  }, [board.cards, search, priorityFilter, categoryFilter, onlyOverdue]);

  const cardsByColumn = useMemo(() => {
    const grouped: Record<KanbanColumnId, KanbanCard[]> = {
      backlog: [],
      in_progress: [],
      review: [],
      revision: [],
      done: [],
    };
    for (const card of filteredCards) {
      grouped[card.column].push(card);
    }
    for (const col of KANBAN_COLUMNS) {
      grouped[col.id].sort((a, b) => a.position - b.position);
    }
    return grouped;
  }, [filteredCards]);

  const hasActiveFilter =
    search.trim().length > 0 || priorityFilter !== "all" || categoryFilter !== "all" || onlyOverdue;

  // Move card (optimistic + backend sync)
  const moveCard = useCallback(
    async (cardId: string, targetColumn: KanbanColumnId, targetPosition: number) => {
      const previousBoard = board;
      const moving = previousBoard.cards.find((c) => c.id === cardId);
      if (!moving) return;

      const sourceCol = moving.column;
      const sourceCards = previousBoard.cards
        .filter((c) => c.column === sourceCol && c.id !== cardId)
        .sort((a, b) => a.position - b.position);

      const destBase =
        sourceCol === targetColumn
          ? sourceCards
          : previousBoard.cards
              .filter((c) => c.column === targetColumn && c.id !== cardId)
              .sort((a, b) => a.position - b.position);

      const clampedIndex = Math.max(0, Math.min(targetPosition, destBase.length));
      if (sourceCol === targetColumn && moving.position === clampedIndex) return;

      const nextDest = [...destBase];
      nextDest.splice(clampedIndex, 0, { ...moving, column: targetColumn });

      const updatedMap = new Map<string, KanbanCard>();
      for (const c of previousBoard.cards) updatedMap.set(c.id, c);

      if (sourceCol !== targetColumn) {
        sourceCards.forEach((c, idx) => {
          updatedMap.set(c.id, { ...c, position: idx });
        });
      }
      nextDest.forEach((c, idx) => {
        updatedMap.set(c.id, { ...c, column: targetColumn, position: idx });
      });

      const nextCards = Array.from(updatedMap.values());
      setBoard({
        ...previousBoard,
        cards: nextCards,
        stats: recomputeStats(nextCards),
      });

      try {
        const res = await fetch(
          `${apiBase}/cards/${encodeURIComponent(cardId)}/move${ownerQuery}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ column: targetColumn, position: clampedIndex }),
          },
        );
        if (!res.ok) {
          throw new Error(await readErrorMessage(res, t("Gagal memindahkan kartu tugas.")));
        }
        await refreshBoard(true);
      } catch (err) {
        setBoard(previousBoard);
        showNotice(
          "error",
          err instanceof Error ? err.message : t("Gagal memindahkan kartu tugas."),
        );
      }
    },
    [apiBase, board, ownerQuery, refreshBoard, showNotice, t],
  );

  // Create card from spacious Trello Popup Modal
  const handleCreateCardSubmit = async (payload: CreateCardSubmitPayload) => {
    if (creatingCard) return;
    setCreatingCard(true);
    try {
      const res = await fetch(`${apiBase}/cards${ownerQuery}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: payload.title,
          description: payload.description,
          column: payload.column,
          priority: payload.priority,
          category: payload.category,
          dueDate: payload.dueDate,
          labels: payload.labels,
          assignees: payload.assignees,
        }),
      });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, t("Gagal menambahkan kartu tugas.")));
      }
      const created = (await res.json()) as KanbanCard;

      // Attach any selected initial links or Riwayat documents
      for (const att of payload.initialAttachments) {
        await fetch(`${apiBase}/cards/${encodeURIComponent(created.id)}/attachments${ownerQuery}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sourceType: att.sourceType,
            sourceId: att.sourceId,
            title: att.title,
            url: att.sourceType === "link" ? att.url : undefined,
          }),
        });
      }

      setCreateModalColumn(null);
      await refreshBoard(true);
      showNotice(
        "success",
        isStudent
          ? t("Kartu tugas berhasil dibuat.")
          : t("Tugas baru berhasil dikirim ke papan mahasiswa."),
      );
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : t("Gagal menambahkan kartu tugas."));
    } finally {
      setCreatingCard(false);
    }
  };

  const handleUpdateCard = async (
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
  ) => {
    try {
      const res = await fetch(`${apiBase}/cards/${encodeURIComponent(cardId)}${ownerQuery}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, t("Gagal memperbarui kartu.")));
      }
      await refreshBoard(true);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : t("Gagal memperbarui kartu."));
    }
  };

  const handleDuplicateCard = async (cardId: string) => {
    try {
      const res = await fetch(
        `${apiBase}/cards/${encodeURIComponent(cardId)}/duplicate${ownerQuery}`,
        { method: "POST" },
      );
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, t("Gagal menyalin kartu.")));
      }
      setSelectedCardId(null);
      await refreshBoard(true);
      showNotice("success", t("Kartu berhasil disalin."));
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : t("Gagal menyalin kartu."));
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    try {
      const res = await fetch(`${apiBase}/cards/${encodeURIComponent(cardId)}${ownerQuery}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, t("Gagal menghapus kartu tugas.")));
      }
      setSelectedCardId(null);
      await refreshBoard(true);
      showNotice("success", t("Kartu tugas berhasil dihapus."));
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : t("Gagal menghapus kartu tugas."));
    }
  };

  const handleAddChecklist = async (cardId: string, title: string) => {
    try {
      const res = await fetch(
        `${apiBase}/cards/${encodeURIComponent(cardId)}/checklists${ownerQuery}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title }),
        },
      );
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, t("Gagal menambahkan checklist.")));
      }
      await refreshBoard(true);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : t("Gagal menambahkan checklist."));
    }
  };

  const handleToggleChecklist = async (cardId: string, itemId: string, done: boolean) => {
    try {
      const res = await fetch(
        `${apiBase}/cards/${encodeURIComponent(cardId)}/checklists/${encodeURIComponent(itemId)}${ownerQuery}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ done }),
        },
      );
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, t("Gagal memperbarui checklist.")));
      }
      await refreshBoard(true);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : t("Gagal memperbarui checklist."));
    }
  };

  const handleDeleteChecklist = async (cardId: string, itemId: string) => {
    try {
      const res = await fetch(
        `${apiBase}/cards/${encodeURIComponent(cardId)}/checklists/${encodeURIComponent(itemId)}${ownerQuery}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, t("Gagal menghapus checklist.")));
      }
      await refreshBoard(true);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : t("Gagal menghapus checklist."));
    }
  };

  const handleAddAttachment = async (
    cardId: string,
    payload: {
      sourceType: "link" | "thesis_document" | "thesis_progress";
      sourceId?: string;
      title?: string;
      url?: string;
    },
  ) => {
    try {
      const res = await fetch(
        `${apiBase}/cards/${encodeURIComponent(cardId)}/attachments${ownerQuery}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, t("Gagal menambahkan lampiran.")));
      }
      await refreshBoard(true);
      showNotice("success", t("Lampiran berhasil ditambahkan."));
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : t("Gagal menambahkan lampiran."));
    }
  };

  const handleDeleteAttachment = async (cardId: string, attachmentId: string) => {
    try {
      const res = await fetch(
        `${apiBase}/cards/${encodeURIComponent(cardId)}/attachments/${encodeURIComponent(attachmentId)}${ownerQuery}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, t("Gagal menghapus lampiran.")));
      }
      await refreshBoard(true);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : t("Gagal menghapus lampiran."));
    }
  };

  const handleAddComment = async (cardId: string, body: string) => {
    try {
      const res = await fetch(
        `${apiBase}/cards/${encodeURIComponent(cardId)}/comments${ownerQuery}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
        },
      );
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, t("Gagal mengirim komentar.")));
      }
      await refreshBoard(true);
    } catch (err) {
      showNotice("error", err instanceof Error ? err.message : t("Gagal mengirim komentar."));
    }
  };

  // Drag handlers
  const handleCardDragStart = (e: React.DragEvent<HTMLElement>, cardId: string) => {
    setDraggingCardId(cardId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", cardId);
  };

  const handleCardDragEnd = () => {
    setDraggingCardId(null);
    setDropTarget(null);
  };

  const handleColumnDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    column: KanbanColumnId,
    fallbackIndex: number,
  ) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (!dropTarget || dropTarget.column !== column || dropTarget.index !== fallbackIndex) {
      setDropTarget({ column, index: fallbackIndex });
    }
  };

  const handleCardDragOver = (
    e: React.DragEvent<HTMLElement>,
    column: KanbanColumnId,
    index: number,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const isBelowMid = e.clientY > rect.top + rect.height / 2;
    const nextIndex = isBelowMid ? index + 1 : index;
    if (!dropTarget || dropTarget.column !== column || dropTarget.index !== nextIndex) {
      setDropTarget({ column, index: nextIndex });
    }
  };

  const handleColumnDrop = (e: React.DragEvent<HTMLDivElement>, column: KanbanColumnId) => {
    e.preventDefault();
    const cardId = draggingCardId || e.dataTransfer.getData("text/plain");
    const targetIndex =
      dropTarget && dropTarget.column === column ? dropTarget.index : cardsByColumn[column].length;
    setDraggingCardId(null);
    setDropTarget(null);
    if (!cardId) return;

    const currentCard = board.cards.find((c) => c.id === cardId);
    if (!currentCard) return;
    let adjustedIndex = targetIndex;
    if (currentCard.column === column) {
      const colCards = board.cards
        .filter((c) => c.column === column)
        .sort((a, b) => a.position - b.position);
      const oldIdx = colCards.findIndex((c) => c.id === cardId);
      if (oldIdx !== -1 && oldIdx < targetIndex) {
        adjustedIndex = Math.max(0, targetIndex - 1);
      }
    }
    void moveCard(cardId, column, adjustedIndex);
  };

  const teamMembers = board.teamMembers ?? [];
  const availableDocuments = board.availableDocuments ?? [];
  const accessibleBoards = board.accessibleBoards ?? [];
  const isCapstone =
    board.isCapstone ?? (board.student.scheme ?? "").toLowerCase().includes("capstone");
  const isBoardOwner = board.currentUser ? board.currentUser.isOwner : true;

  const surfaceCardClass = isStudent
    ? "rounded-2xl border border-border bg-background shadow-sm"
    : "rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3";

  const mutedTextClass = isStudent ? "text-muted-foreground" : "text-gray-500 dark:text-gray-400";

  const primaryTextClass = isStudent ? "text-foreground" : "text-gray-900 dark:text-white/95";

  return (
    <div className="flex flex-col gap-4">
      {/* Notice Toast */}
      {notice && (
        <output
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            notice.tone === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
              : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.tone === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="rounded-lg p-1 opacity-70 hover:opacity-100"
            aria-label={t("Tutup notifikasi")}
          >
            <X className="h-4 w-4" />
          </button>
        </output>
      )}

      {/* Compact KPI Bar */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5" data-tour="kanban-kpi">
        <div className={`${surfaceCardClass} p-3.5 sm:col-span-2`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs font-medium ${mutedTextClass}`}>
              {t("Penyelesaian Papan Tugas")}
            </span>
            <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
              {board.stats.donePercent}%
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${board.stats.donePercent}%` }}
            />
          </div>
          <p className={`mt-1.5 text-xs ${mutedTextClass}`}>
            {t("{done} dari {total} kartu selesai", {
              done: board.stats.byColumn.done,
              total: board.stats.total,
            })}
          </p>
        </div>

        <div className={`${surfaceCardClass} flex items-center justify-between p-3.5`}>
          <div>
            <p className={`text-xs ${mutedTextClass}`}>{t("Sedang Dikerjakan")}</p>
            <p className={`mt-0.5 text-2xl font-bold ${primaryTextClass}`}>
              {board.stats.byColumn.in_progress}
            </p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
            <Clock className="h-4 w-4" />
          </span>
        </div>

        <div className={`${surfaceCardClass} flex items-center justify-between p-3.5`}>
          <div>
            <p className={`text-xs ${mutedTextClass}`}>{t("Siap Review Dosen")}</p>
            <p className={`mt-0.5 text-2xl font-bold ${primaryTextClass}`}>
              {board.stats.byColumn.review}
            </p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
            <GraduationCap className="h-4 w-4" />
          </span>
        </div>

        <div
          className={`${surfaceCardClass} flex items-center justify-between p-3.5 ${
            board.stats.overdueCount > 0
              ? "border-rose-200 bg-rose-50/60 dark:border-rose-900/50 dark:bg-rose-950/20"
              : ""
          }`}
        >
          <div>
            <p className={`text-xs ${mutedTextClass}`}>{t("Melewati Tenggat")}</p>
            <p
              className={`mt-0.5 text-2xl font-bold ${
                board.stats.overdueCount > 0 ? "text-rose-600 dark:text-rose-400" : primaryTextClass
              }`}
            >
              {board.stats.overdueCount}
            </p>
          </div>
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              board.stats.overdueCount > 0
                ? "bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-300"
                : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
            }`}
          >
            <AlertCircle className="h-4 w-4" />
          </span>
        </div>
      </div>

      {/* Authentic Trello Board Container */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-linear-to-br from-slate-100/90 via-blue-50/40 to-slate-100/90 shadow-sm dark:border-gray-800 dark:from-slate-950 dark:via-slate-900/95 dark:to-slate-950">
        {/* Trello Top Board Header Bar */}
        <div
          data-tour="kanban-toolbar"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur-md dark:border-gray-800 dark:bg-gray-900/80"
        >
          {/* Left: Board Title, Scheme Badge, Shared Capstone Board Switcher */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <KanbanSquare className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                  {isCapstone ? t("Papan Tim Capstone") : t("Papan Tugas Skripsi")}
                </h2>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    isCapstone
                      ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                      : "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                  }`}
                >
                  {t(board.student.scheme || "Reguler")}
                </span>
              </div>
              <p className="truncate text-[11px] text-gray-500 dark:text-gray-400">
                {board.student.name || board.student.nim} · {board.student.nim}
              </p>
            </div>

            {/* Capstone Shared Board Switcher */}
            {isStudent && accessibleBoards.length > 1 && (
              <select
                value={board.student.id}
                onChange={(e) => void refreshBoard(false, e.target.value)}
                aria-label={t("Pilih papan tugas")}
                className="ml-1 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-800 outline-none focus:border-indigo-500 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200"
              >
                {accessibleBoards.map((b) => (
                  <option key={b.ownerId} value={b.ownerId}>
                    {b.isOwner
                      ? `${t("Papan Saya")} (${b.memberCount} ${t("anggota")})`
                      : `${t("Tim")} ${b.ownerName} (${b.memberCount} ${t("anggota")})`}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Right: Team Avatars + Invite Capstone Team + Filter + Activity + Create Card */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Team Members Avatar Stack */}
            {teamMembers.length > 0 && (
              <div className="flex items-center -space-x-1.5 pr-1">
                {teamMembers.slice(0, 5).map((member) => (
                  <span
                    key={member.id}
                    title={`${member.name} (${member.role === "owner" ? t("Ketua") : t("Anggota Tim")})`}
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ring-white dark:ring-gray-900 ${
                      member.role === "owner" ? "bg-blue-600" : "bg-indigo-500"
                    }`}
                  >
                    {getInitials(member.name)}
                  </span>
                ))}
                {teamMembers.length > 5 && (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-200 text-[10px] font-bold text-gray-700 ring-2 ring-white dark:bg-gray-700 dark:text-gray-200 dark:ring-gray-900">
                    +{teamMembers.length - 5}
                  </span>
                )}
              </div>
            )}

            {/* Invite Capstone Team Button (Capstone boards only!) */}
            {isStudent && isCapstone && (
              <button
                type="button"
                onClick={() => setShowTeamModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
              >
                {isBoardOwner ? (
                  <>
                    <UserPlus className="h-3.5 w-3.5" />
                    {t("Undang Tim")}
                  </>
                ) : (
                  <>
                    <Users className="h-3.5 w-3.5" />
                    {t("Anggota Tim")} ({teamMembers.length})
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                showFilters || hasActiveFilter
                  ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              {t("Filter")}
              {hasActiveFilter && <span className="h-2 w-2 rounded-full bg-blue-600" />}
            </button>

            <button
              type="button"
              data-tour="kanban-activity-btn"
              onClick={() => setShowActivities((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                showActivities
                  ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              {t("Aktivitas")} ({board.activities.length})
            </button>

            <button
              type="button"
              onClick={() => void refreshBoard(false)}
              disabled={refreshing}
              className="rounded-xl border border-gray-200 bg-white p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
              title={t("Muat ulang papan")}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              data-tour="kanban-create"
              onClick={() => setCreateModalColumn("backlog")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              {isStudent ? t("Buat Kartu") : t("Beri Tugas")}
            </button>
          </div>
        </div>

        {/* Collapsible Filter Ribbon */}
        {(showFilters || hasActiveFilter) && (
          <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200/80 bg-white/70 px-4 py-2.5 dark:border-gray-800 dark:bg-gray-900/50">
            <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("Cari judul, label, anggota...")}
                className="w-full rounded-xl border border-gray-200 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-950"
              />
            </div>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as KanbanPriority | "all")}
              aria-label={t("Filter prioritas")}
              className="rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-200"
            >
              <option value="all">{t("Semua Prioritas")}</option>
              {(Object.keys(PRIORITY_META) as KanbanPriority[]).map((p) => (
                <option key={p} value={p}>
                  {locale === "en" ? PRIORITY_META[p].labelEn : PRIORITY_META[p].labelId}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label={t("Filter kategori")}
              className="rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-200"
            >
              <option value="all">{t("Semua Bab / Tahap")}</option>
              {KANBAN_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyOverdue((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                onlyOverdue
                  ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                  : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-300"
              }`}
            >
              <AlertCircle className="h-3.5 w-3.5" />
              {t("Hanya Terlambat")}
            </button>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPriorityFilter("all");
                  setCategoryFilter("all");
                  setOnlyOverdue(false);
                }}
                className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                {t("Reset")}
              </button>
            )}
          </div>
        )}

        {/* Board Canvas + Optional Right Activity Drawer */}
        <div
          className={`grid gap-4 p-4 ${showActivities ? "xl:grid-cols-[1fr_320px]" : "grid-cols-1"}`}
        >
          {/* Horizontal Trello Lists */}
          <div className="overflow-x-auto pb-2" data-tour="kanban-columns">
            <div className="flex min-w-max items-start gap-3.5">
              {KANBAN_COLUMNS.map((col) => {
                const colCards = cardsByColumn[col.id];
                const isDropColumn = dropTarget?.column === col.id;
                const colTitle = locale === "en" ? col.labelEn : col.labelId;
                const colHint = locale === "en" ? col.hintEn : col.hintId;

                return (
                  <div
                    key={col.id}
                    onDragOver={(e) => handleColumnDragOver(e, col.id, colCards.length)}
                    onDrop={(e) => handleColumnDrop(e, col.id)}
                    className={`flex w-[285px] shrink-0 flex-col rounded-2xl border border-t-4 transition ${
                      col.headerBgClass
                    } ${
                      isDropColumn
                        ? `ring-2 ${col.ringClass} border-blue-400 bg-blue-50/70 dark:border-blue-700 dark:bg-blue-950/30`
                        : "border-slate-200/90 bg-[#f1f2f4] dark:border-gray-800 dark:bg-gray-900/90"
                    }`}
                  >
                    {/* List Header */}
                    <div className="flex items-start justify-between gap-2 px-3.5 pb-2 pt-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${col.dotClass}`} />
                          <h3 className={`truncate text-sm font-bold ${primaryTextClass}`}>
                            {colTitle}
                          </h3>
                        </div>
                        <p className={`mt-0.5 truncate text-[11px] ${mutedTextClass}`}>{colHint}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-gray-700 shadow-2xs ring-1 ring-gray-200/80 dark:bg-gray-800 dark:text-gray-200 dark:ring-gray-700">
                        {colCards.length}
                      </span>
                    </div>

                    {/* Cards List */}
                    <div className="flex min-h-[110px] flex-col gap-2.5 px-2.5 pb-2 pt-1">
                      {colCards.length === 0 && (
                        <div
                          className={`rounded-xl border border-dashed px-3 py-6 text-center text-xs ${
                            isDropColumn
                              ? "border-blue-400 bg-blue-50 text-blue-700 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                              : "border-gray-300/80 text-gray-400 dark:border-gray-700 dark:text-gray-500"
                          }`}
                        >
                          {isDropColumn
                            ? t("Lepaskan kartu di sini")
                            : t("Belum ada kartu di daftar ini")}
                        </div>
                      )}

                      {colCards.map((card, index) => {
                        const overdue = isCardOverdue(card);
                        const doneChecklist = card.checklists.filter((item) => item.done).length;
                        const totalChecklist = card.checklists.length;
                        const attachmentCount =
                          (card.attachments?.length ?? 0) +
                          (card.referenceLink &&
                          !(card.attachments ?? []).some((a) => a.url === card.referenceLink)
                            ? 1
                            : 0);
                        const assignees = card.assignees ?? [];
                        const priorityMeta = PRIORITY_META[card.priority] ?? PRIORITY_META.medium;
                        const isDragging = draggingCardId === card.id;
                        const showTopIndicator =
                          dropTarget?.column === col.id && dropTarget.index === index;
                        const showBottomIndicator =
                          dropTarget?.column === col.id &&
                          index === colCards.length - 1 &&
                          dropTarget.index >= colCards.length;

                        return (
                          <div key={card.id} className="relative">
                            {showTopIndicator && (
                              <div className="mb-2 h-1 rounded-full bg-blue-500" />
                            )}
                            <button
                              type="button"
                              draggable
                              onDragStart={(e) => handleCardDragStart(e, card.id)}
                              onDragEnd={handleCardDragEnd}
                              onDragOver={(e) => handleCardDragOver(e, col.id, index)}
                              onClick={() => setSelectedCardId(card.id)}
                              className={`group block w-full cursor-grab rounded-xl border bg-white p-3 text-left shadow-xs transition hover:border-blue-400 hover:shadow-md active:cursor-grabbing dark:bg-gray-950/90 dark:hover:border-blue-600 ${
                                isDragging
                                  ? "scale-[0.97] border-blue-400 opacity-50"
                                  : overdue
                                    ? "border-rose-300 dark:border-rose-900/70"
                                    : "border-gray-200/90 dark:border-gray-800"
                              }`}
                            >
                              {/* Trello Top Labels Strip */}
                              {(card.labels.length > 0 || card.createdByRole === "admin") && (
                                <div className="mb-2 flex flex-wrap items-center gap-1">
                                  {card.createdByRole === "admin" && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                                      <GraduationCap className="h-2.5 w-2.5" />
                                      {t("Dari Dosen")}
                                    </span>
                                  )}
                                  {card.labels.map((label) => (
                                    <span
                                      key={`${card.id}-${label.text}`}
                                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${LABEL_COLOR_CLASS[label.color] ?? LABEL_COLOR_CLASS.slate}`}
                                    >
                                      {label.text}
                                    </span>
                                  ))}
                                </div>
                              )}

                              {/* Card Title + Grip */}
                              <div className="flex items-start justify-between gap-2">
                                <p
                                  className={`line-clamp-3 text-sm font-semibold leading-snug ${primaryTextClass}`}
                                >
                                  {card.title}
                                </p>
                                <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-gray-300 opacity-0 transition group-hover:text-gray-500 group-hover:opacity-100 dark:text-gray-600" />
                              </div>

                              {/* Category + Priority Row */}
                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                                  {card.category}
                                </span>
                                <span
                                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${priorityMeta.className}`}
                                >
                                  {locale === "en" ? priorityMeta.labelEn : priorityMeta.labelId}
                                </span>
                              </div>

                              {/* Trello Card Footer Badges + Assignee Avatars */}
                              <div className="mt-2.5 flex items-center justify-between gap-2 pt-1.5 text-[11px]">
                                <div className="flex flex-wrap items-center gap-2 text-gray-500 dark:text-gray-400">
                                  {card.dueDate && (
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold ${
                                        card.column === "done"
                                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
                                          : overdue
                                            ? "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
                                            : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                                      }`}
                                    >
                                      <Calendar className="h-3 w-3" />
                                      {formatDueDate(card.dueDate, locale)}
                                    </span>
                                  )}
                                  {card.description && (
                                    <span title={t("Memiliki deskripsi")}>
                                      <AlignLeft className="h-3.5 w-3.5" />
                                    </span>
                                  )}
                                  {attachmentCount > 0 && (
                                    <span
                                      className="inline-flex items-center gap-0.5"
                                      title={t("Lampiran")}
                                    >
                                      <Paperclip className="h-3 w-3" />
                                      {attachmentCount}
                                    </span>
                                  )}
                                  {totalChecklist > 0 && (
                                    <span
                                      className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-semibold ${
                                        doneChecklist === totalChecklist
                                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
                                          : ""
                                      }`}
                                    >
                                      <CheckSquare className="h-3 w-3" />
                                      {doneChecklist}/{totalChecklist}
                                    </span>
                                  )}
                                  {card.comments.length > 0 && (
                                    <span className="inline-flex items-center gap-0.5">
                                      <MessageSquare className="h-3 w-3" />
                                      {card.comments.length}
                                    </span>
                                  )}
                                </div>

                                {/* Assignee Avatars (Trello bottom-right!) */}
                                {assignees.length > 0 && (
                                  <div className="flex shrink-0 items-center -space-x-1.5">
                                    {assignees.slice(0, 3).map((person) => (
                                      <span
                                        key={person.email}
                                        title={person.name}
                                        className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-[9px] font-bold text-white ring-2 ring-white dark:ring-gray-950"
                                      >
                                        {getInitials(person.name)}
                                      </span>
                                    ))}
                                    {assignees.length > 3 && (
                                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-200 text-[9px] font-bold text-gray-700 ring-2 ring-white dark:bg-gray-700 dark:text-gray-200 dark:ring-gray-950">
                                        +{assignees.length - 3}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </button>
                            {showBottomIndicator && (
                              <div className="mt-2 h-1 rounded-full bg-blue-500" />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Trello List Footer: Opens Spacious Create Card Popup Modal */}
                    <div className="px-2.5 pb-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setCreateModalColumn(col.id)}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-gray-600 transition hover:bg-white hover:text-gray-900 hover:shadow-2xs dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
                      >
                        <Plus className="h-4 w-4" />
                        {t("Tambah kartu")}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Activity Timeline Drawer */}
          {showActivities && (
            <aside className="flex max-h-[680px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-950">
              <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-800">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <h3 className={`text-sm font-bold ${primaryTextClass}`}>
                    {t("Aktivitas Papan")}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowActivities(false)}
                  className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800"
                  aria-label={t("Tutup riwayat")}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 divide-y divide-gray-100 overflow-y-auto px-4 py-2 dark:divide-gray-800">
                {board.activities.length === 0 ? (
                  <p className={`py-8 text-center text-xs ${mutedTextClass}`}>
                    {t("Belum ada aktivitas tercatat pada papan tugas ini.")}
                  </p>
                ) : (
                  board.activities.map((act: KanbanActivity) => (
                    <div key={act.id} className="py-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            act.actorRole === "admin"
                              ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                              : "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                          }`}
                        >
                          {act.actorRole === "admin" ? (
                            <GraduationCap className="h-2.5 w-2.5" />
                          ) : (
                            <User className="h-2.5 w-2.5" />
                          )}
                          {act.actorName}
                        </span>
                        <span className={`shrink-0 text-[10px] ${mutedTextClass}`}>
                          {formatDateTime(act.createdAt, locale)}
                        </span>
                      </div>
                      <p className={`mt-1.5 leading-relaxed ${primaryTextClass}`}>
                        {act.detail || act.cardTitle}
                      </p>
                      {act.fromColumn && act.toColumn && (
                        <div className="mt-1.5 flex items-center gap-1.5 text-[10px]">
                          <span className="rounded bg-gray-100 px-1.5 py-0.5 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                            {columnLabel(act.fromColumn, locale)}
                          </span>
                          <ArrowRight className="h-3 w-3 text-gray-400" />
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 font-medium text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                            {columnLabel(act.toColumn, locale)}
                          </span>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Spacious Trello Create Card Popup Modal */}
      <CreateCardModal
        open={createModalColumn !== null}
        defaultColumn={createModalColumn ?? "backlog"}
        isStudent={isStudent}
        teamMembers={teamMembers}
        availableDocuments={availableDocuments}
        submitting={creatingCard}
        onClose={() => setCreateModalColumn(null)}
        onSubmit={handleCreateCardSubmit}
      />

      {/* Authentic 2-Column Trello Card Detail Popup Modal */}
      {selectedCard && (
        <CardDetailModal
          card={selectedCard}
          isStudent={isStudent}
          teamMembers={teamMembers}
          availableDocuments={availableDocuments}
          cardActivities={selectedCardActivities}
          onClose={() => setSelectedCardId(null)}
          onUpdateCard={handleUpdateCard}
          onMoveCard={(cardId, targetCol) =>
            moveCard(cardId, targetCol, cardsByColumn[targetCol].length)
          }
          onDuplicateCard={handleDuplicateCard}
          onDeleteCard={handleDeleteCard}
          onAddChecklist={handleAddChecklist}
          onToggleChecklist={handleToggleChecklist}
          onDeleteChecklist={handleDeleteChecklist}
          onAddAttachment={handleAddAttachment}
          onDeleteAttachment={handleDeleteAttachment}
          onAddComment={handleAddComment}
        />
      )}

      {/* Capstone Team Invite Modal */}
      <CapstoneTeamModal
        open={showTeamModal}
        isOwner={isBoardOwner}
        teamMembers={teamMembers}
        onClose={() => setShowTeamModal(false)}
        onTeamChanged={() => refreshBoard(true)}
      />
    </div>
  );
}
