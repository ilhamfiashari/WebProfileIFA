"use client";

import { useT } from "@/i18n/client";
import {
  ArrowDownUp,
  Bookmark,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock3,
  MessageCircle,
  MessageSquare,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import styles from "./PerwalianDashboard.module.css";
import {
  CHAT_STORAGE_EVENT,
  type StoredConversation,
  readConversation,
  readConversations,
  selectConversation,
  setConversationSaved,
} from "./perwalianChatStorage";

function useConversations(accountId: string) {
  const [data, setData] = useState<{
    conversations: StoredConversation[];
    activeId: string | null;
  }>({ conversations: [], activeId: null });
  const refresh = useCallback(() => {
    const active = readConversation(accountId);
    setData({ conversations: readConversations(accountId), activeId: active?.id ?? null });
  }, [accountId]);

  useEffect(() => {
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener(CHAT_STORAGE_EVENT, refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener(CHAT_STORAGE_EVENT, refresh);
    };
  }, [refresh]);

  return data;
}

function formatDate(at: number) {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(at));
}

type TimeRange = "all" | "today" | "7days" | "30days";
type SortOrder = "newest" | "oldest";
const PAGE_SIZE_OPTIONS = [5, 10, 20] as const;

function matchesCategory(conversation: StoredConversation, filter: string) {
  if (filter === "all") return true;
  if (filter === "saved") return conversation.saved;

  const searchableText = conversation.messages
    .map((message) => message.content)
    .join(" ")
    .toLocaleLowerCase();
  if (filter === "krs") return /\bkrs\b|mata kuliah|sks|kurikulum/.test(searchableText);
  if (filter === "schedule") return /jadwal|kelas|ruang|jam kuliah/.test(searchableText);
  if (filter === "issues")
    return /kendala|masalah|gagal|error|tidak bisa|bentrok/.test(searchableText);
  return true;
}

function matchesTimeRange(conversation: StoredConversation, range: TimeRange) {
  if (range === "all") return true;
  const now = new Date();
  if (range === "today") {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return conversation.updatedAt >= startOfToday;
  }
  const days = range === "7days" ? 7 : 30;
  return conversation.updatedAt >= now.getTime() - days * 24 * 60 * 60 * 1000;
}

export function PerwalianHistoryPanel({
  accountId,
  filter,
}: {
  accountId: string;
  filter: string;
}) {
  const t = useT();
  const { conversations } = useConversations(accountId);
  const [query, setQuery] = useState("");
  const [timeRange, setTimeRange] = useState<TimeRange>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE_OPTIONS[0]);
  const [page, setPage] = useState(1);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredConversations = conversations
    .filter((item) => matchesCategory(item, filter))
    .filter((item) => matchesTimeRange(item, timeRange))
    .filter((item) =>
      [item.title, ...item.messages.map((message) => message.content)]
        .join(" ")
        .toLocaleLowerCase()
        .includes(normalizedQuery),
    )
    .sort((first, second) =>
      sortOrder === "newest"
        ? second.updatedAt - first.updatedAt
        : first.updatedAt - second.updatedAt,
    );
  const totalItems = filteredConversations.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStartIndex = (currentPage - 1) * pageSize;
  const paginatedConversations = filteredConversations.slice(
    pageStartIndex,
    pageStartIndex + pageSize,
  );
  const rangeStart = totalItems === 0 ? 0 : pageStartIndex + 1;
  const rangeEnd = Math.min(pageStartIndex + pageSize, totalItems);
  const pageWindowStart = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  const visiblePages = Array.from(
    { length: Math.min(5, totalPages) },
    (_, index) => pageWindowStart + index,
  );
  const filtersActive = filter !== "all" || timeRange !== "all" || normalizedQuery.length > 0;
  const filters = [
    { value: "all", label: t("Semua") },
    { value: "krs", label: "KRS" },
    { value: "schedule", label: t("Jadwal") },
    { value: "issues", label: t("Kendala") },
    { value: "saved", label: t("Tersimpan") },
  ];
  return (
    <section className={styles.historyPanel} aria-label={t("Daftar histori chat")}>
      <div className={styles.historyToolbar}>
        <label
          className={`${styles.historySearch} ${styles.historySearchActive}`}
          title={t("Pencarian percakapan lokal")}
        >
          <Search size={19} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder={t("Cari percakapan...")}
            aria-label={t("Cari percakapan...")}
          />
        </label>
        <div className={styles.historyFilters} aria-label={t("Filter histori chat")}>
          {filters.map(({ value, label }) => (
            <Link
              key={value}
              href={{ pathname: "/perwalian-mhs-ifa", query: { view: "history", filter: value } }}
              className={`${styles.filterPill} ${filter === value ? styles.filterActive : ""}`}
              aria-current={filter === value ? "true" : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      <div className={styles.historyAdvancedFilters}>
        <span className={styles.historyAdvancedLabel}>
          <SlidersHorizontal size={15} aria-hidden="true" />
          {t("Filter lanjutan")}
        </span>
        <label className={styles.historySelectField}>
          <Clock3 size={15} aria-hidden="true" />
          <span className={styles.srOnly}>{t("Rentang waktu")}</span>
          <select
            value={timeRange}
            onChange={(event) => {
              setTimeRange(event.target.value as TimeRange);
              setPage(1);
            }}
            aria-label={t("Rentang waktu")}
          >
            <option value="all">{t("Semua waktu")}</option>
            <option value="today">{t("Hari ini")}</option>
            <option value="7days">{t("7 hari terakhir")}</option>
            <option value="30days">{t("30 hari terakhir")}</option>
          </select>
        </label>
        <label className={styles.historySelectField}>
          <ArrowDownUp size={15} aria-hidden="true" />
          <span className={styles.srOnly}>{t("Urutan percakapan")}</span>
          <select
            value={sortOrder}
            onChange={(event) => {
              setSortOrder(event.target.value as SortOrder);
              setPage(1);
            }}
            aria-label={t("Urutan percakapan")}
          >
            <option value="newest">{t("Terbaru dulu")}</option>
            <option value="oldest">{t("Terlama dulu")}</option>
          </select>
        </label>
      </div>

      <div className={styles.historySectionHeading}>
        <h2>{filter === "saved" ? t("Chat Tersimpan") : t("Percakapan Saya")}</h2>
        <span>{t("{count} percakapan", { count: totalItems })}</span>
      </div>

      {paginatedConversations.length > 0 ? (
        <div className={styles.historyConversationList}>
          {paginatedConversations.map((item) => (
            <article key={item.id} className={styles.historyConversationCard}>
              <span className={styles.historyConversationIcon} aria-hidden="true">
                <MessageSquare size={23} />
              </span>
              <div className={styles.historyConversationBody}>
                <div className={styles.historyConversationTitle}>
                  <h3>{item.title}</h3>
                  {item.saved && <span>{t("Tersimpan")}</span>}
                </div>
                <p>{item.messages.at(-1)?.content}</p>
                <small>
                  <CalendarDays size={13} aria-hidden="true" />
                  {formatDate(item.updatedAt)} · {item.messages.length} {t("pesan")}
                </small>
              </div>
              <div className={styles.historyConversationActions}>
                <button
                  type="button"
                  className={item.saved ? styles.historySavedButton : ""}
                  onClick={() => setConversationSaved(accountId, !item.saved, item.id)}
                  aria-label={item.saved ? t("Hapus dari chat tersimpan") : t("Simpan Chat")}
                  title={item.saved ? t("Hapus dari chat tersimpan") : t("Simpan Chat")}
                >
                  <Bookmark
                    size={17}
                    fill={item.saved ? "currentColor" : "none"}
                    aria-hidden="true"
                  />
                </button>
                <Link
                  href="/perwalian-mhs-ifa"
                  onClick={() => selectConversation(accountId, item.id)}
                >
                  {t("Buka")}
                  <ChevronRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className={styles.historyEmpty}>
          <div className={styles.historyEmptyArtwork} aria-hidden="true">
            <MessageSquare size={34} />
          </div>
          <h3>
            {filtersActive && conversations.length > 0
              ? t("Tidak ada percakapan sesuai filter")
              : filter === "saved"
                ? t("Belum ada chat tersimpan")
                : t("Belum ada riwayat percakapan")}
          </h3>
          <p>
            {filtersActive && conversations.length > 0
              ? t("Coba ubah kata kunci, kategori, atau rentang waktu yang dipilih.")
              : filter === "saved"
                ? t("Tekan ikon simpan pada ruang chat agar percakapan muncul di sini.")
                : t(
                    "Mulai percakapan di chatbot. Riwayat tetap tersedia saat kamu berpindah menu.",
                  )}
          </p>
          {filtersActive && conversations.length > 0 ? (
            <Link
              href="/perwalian-mhs-ifa?view=history"
              className={styles.backToChat}
              onClick={() => {
                setQuery("");
                setTimeRange("all");
                setPage(1);
              }}
            >
              {t("Atur ulang filter")}
            </Link>
          ) : (
            <Link href="/perwalian-mhs-ifa" className={styles.backToChat}>
              <MessageCircle size={17} aria-hidden="true" />
              {t("Kembali ke Chatbot")}
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
      )}

      {totalItems > 0 && (
        <nav className={styles.historyPagination} aria-label={t("Navigasi halaman riwayat")}>
          <label className={styles.historyPageSize}>
            <span>{t("Item per halaman")}</span>
            <select
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
            >
              {PAGE_SIZE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          <span className={styles.historyPageSummary}>
            {t("Menampilkan {start}–{end} dari {total}", {
              start: rangeStart,
              end: rangeEnd,
              total: totalItems,
            })}
          </span>
          <div className={styles.historyPageButtons}>
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              aria-label={t("Halaman sebelumnya")}
              title={t("Halaman sebelumnya")}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            {visiblePages.map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                className={pageNumber === currentPage ? styles.historyPageActive : ""}
                onClick={() => setPage(pageNumber)}
                aria-current={pageNumber === currentPage ? "page" : undefined}
                aria-label={t("Buka halaman {page}", { page: pageNumber })}
              >
                {pageNumber}
              </button>
            ))}
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              aria-label={t("Halaman berikutnya")}
              title={t("Halaman berikutnya")}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
          <span className={styles.srOnly} aria-live="polite">
            {t("Halaman {page} dari {total}", { page: currentPage, total: totalPages })}
          </span>
        </nav>
      )}
    </section>
  );
}

export function PerwalianHistoryDetails({
  accountId,
  savedOnly = false,
}: {
  accountId: string;
  savedOnly?: boolean;
}) {
  const t = useT();
  const { conversations, activeId } = useConversations(accountId);
  const activeConversation =
    conversations.find((item) => item.id === activeId) ?? conversations[0] ?? null;
  const conversation = savedOnly
    ? (conversations.find((item) => item.saved) ?? null)
    : activeConversation;

  return (
    <>
      <section className={styles.historyDetailCard} aria-label={t("Detail Riwayat")}>
        <h2>{savedOnly ? t("Detail Chat Tersimpan") : t("Detail Riwayat")}</h2>
        {conversation ? (
          <div className={styles.historyDetailContent}>
            <span className={styles.detailEmptyIcon} aria-hidden="true">
              <MessageSquare size={23} />
            </span>
            <strong>{conversation.title}</strong>
            <dl className={styles.historyDetailTimes}>
              <div>
                <dt>{t("Dibuat")}</dt>
                <dd>{formatDate(conversation.createdAt)}</dd>
              </div>
              <div>
                <dt>{t("Terakhir diperbarui")}</dt>
                <dd>{formatDate(conversation.updatedAt)}</dd>
              </div>
            </dl>
            <p>{conversation.messages.at(-1)?.content}</p>
          </div>
        ) : (
          <div className={styles.historyDetailEmpty}>
            <span className={styles.detailEmptyIcon} aria-hidden="true">
              <MessageSquare size={23} />
            </span>
            <strong>{t("Belum ada percakapan dipilih")}</strong>
            <p>
              {savedOnly
                ? t("Simpan percakapan dari ruang chat agar detailnya muncul di sini.")
                : t("Detail dan ringkasan akan muncul setelah kamu membuka riwayat chat.")}
            </p>
          </div>
        )}
        <div className={styles.historyDetailActions}>
          {conversation ? (
            <Link
              href="/perwalian-mhs-ifa"
              className={styles.detailPrimary}
              onClick={() => selectConversation(accountId, conversation.id)}
            >
              <MessageCircle size={16} aria-hidden="true" />
              {t("Lanjutkan Chat")}
            </Link>
          ) : (
            <button type="button" disabled className={styles.detailPrimary}>
              <MessageCircle size={16} aria-hidden="true" />
              {t("Lanjutkan Chat")}
            </button>
          )}
          <button
            type="button"
            disabled={!conversation}
            onClick={() =>
              conversation && setConversationSaved(accountId, !conversation.saved, conversation.id)
            }
          >
            <Bookmark
              size={16}
              fill={conversation?.saved ? "currentColor" : "none"}
              aria-hidden="true"
            />
            {conversation?.saved ? t("Hapus dari Tersimpan") : t("Simpan Chat")}
          </button>
          <button type="button" disabled>
            <ClipboardList size={16} aria-hidden="true" />
            {t("Unduh Rekap (PDF)")}
          </button>
        </div>
      </section>
      <section className={styles.historyTopicsCard}>
        <h2>{t("Penyimpanan Riwayat")}</h2>
        <p>{t("Riwayat disimpan khusus untuk akun ini pada perangkat yang sedang digunakan.")}</p>
      </section>
    </>
  );
}
