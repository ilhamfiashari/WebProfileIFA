"use client";

import { useT } from "@/i18n/client";
import {
  ArrowDownUp,
  Bookmark,
  CalendarDays,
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
  readConversation,
  setConversationSaved,
  type StoredConversation,
} from "./perwalianChatStorage";

function useConversation(accountId: string) {
  const [conversation, setConversation] = useState<StoredConversation | null>(null);
  const refresh = useCallback(() => setConversation(readConversation(accountId)), [accountId]);

  useEffect(() => {
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener(CHAT_STORAGE_EVENT, refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener(CHAT_STORAGE_EVENT, refresh);
    };
  }, [refresh]);

  return conversation;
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
  const conversation = useConversation(accountId);
  const [query, setQuery] = useState("");
  const [timeRange, setTimeRange] = useState<TimeRange>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const matchesQuery = conversation
    ? [conversation.title, ...conversation.messages.map((message) => message.content)]
        .join(" ")
        .toLocaleLowerCase()
        .includes(normalizedQuery)
    : false;
  const visibleConversation =
    conversation &&
    matchesCategory(conversation, filter) &&
    matchesTimeRange(conversation, timeRange) &&
    matchesQuery
      ? conversation
      : null;
  const filtersActive = filter !== "all" || timeRange !== "all" || normalizedQuery.length > 0;
  const filters = [
    { value: "all", label: t("Semua") },
    { value: "krs", label: "KRS" },
    { value: "schedule", label: t("Jadwal") },
    { value: "issues", label: t("Kendala") },
    { value: "saved", label: t("Tersimpan") },
  ];
  const lastMessage = visibleConversation?.messages.at(-1)?.content;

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
            onChange={(event) => setQuery(event.target.value)}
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
            onChange={(event) => setTimeRange(event.target.value as TimeRange)}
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
            onChange={(event) => setSortOrder(event.target.value as SortOrder)}
            aria-label={t("Urutan percakapan")}
          >
            <option value="newest">{t("Terbaru dulu")}</option>
            <option value="oldest">{t("Terlama dulu")}</option>
          </select>
        </label>
      </div>

      <div className={styles.historySectionHeading}>
        <h2>{filter === "saved" ? t("Chat Tersimpan") : t("Percakapan Saya")}</h2>
        <span>{t("{count} percakapan", { count: visibleConversation ? 1 : 0 })}</span>
      </div>

      {visibleConversation ? (
        <article className={styles.historyConversationCard}>
          <span className={styles.historyConversationIcon} aria-hidden="true">
            <MessageSquare size={23} />
          </span>
          <div className={styles.historyConversationBody}>
            <div className={styles.historyConversationTitle}>
              <h3>{visibleConversation.title}</h3>
              {visibleConversation.saved && <span>{t("Tersimpan")}</span>}
            </div>
            <p>{lastMessage}</p>
            <small>
              <CalendarDays size={13} aria-hidden="true" />
              {formatDate(visibleConversation.updatedAt)} · {visibleConversation.messages.length}{" "}
              {t("pesan")}
            </small>
          </div>
          <div className={styles.historyConversationActions}>
            <button
              type="button"
              className={visibleConversation.saved ? styles.historySavedButton : ""}
              onClick={() => setConversationSaved(accountId, !visibleConversation.saved)}
              aria-label={
                visibleConversation.saved ? t("Hapus dari chat tersimpan") : t("Simpan Chat")
              }
              title={visibleConversation.saved ? t("Hapus dari chat tersimpan") : t("Simpan Chat")}
            >
              <Bookmark
                size={17}
                fill={visibleConversation.saved ? "currentColor" : "none"}
                aria-hidden="true"
              />
            </button>
            <Link href="/perwalian-mhs-ifa">
              {t("Buka")}
              <ChevronRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </article>
      ) : (
        <div className={styles.historyEmpty}>
          <div className={styles.historyEmptyArtwork} aria-hidden="true">
            <MessageSquare size={34} />
          </div>
          <h3>
            {filtersActive && conversation
              ? t("Tidak ada percakapan sesuai filter")
              : filter === "saved"
                ? t("Belum ada chat tersimpan")
                : t("Belum ada riwayat percakapan")}
          </h3>
          <p>
            {filtersActive && conversation
              ? t("Coba ubah kata kunci, kategori, atau rentang waktu yang dipilih.")
              : filter === "saved"
                ? t("Tekan ikon simpan pada ruang chat agar percakapan muncul di sini.")
                : t(
                    "Mulai percakapan di chatbot. Riwayat tetap tersedia saat kamu berpindah menu.",
                  )}
          </p>
          {filtersActive && conversation ? (
            <Link
              href="/perwalian-mhs-ifa?view=history"
              className={styles.backToChat}
              onClick={() => {
                setQuery("");
                setTimeRange("all");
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
    </section>
  );
}

export function PerwalianHistoryDetails({ accountId }: { accountId: string }) {
  const t = useT();
  const conversation = useConversation(accountId);

  return (
    <>
      <section className={styles.historyDetailCard} aria-label={t("Detail Riwayat")}>
        <h2>{t("Detail Riwayat")}</h2>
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
            <p>{t("Detail dan ringkasan akan muncul setelah kamu membuka riwayat chat.")}</p>
          </div>
        )}
        <div className={styles.historyDetailActions}>
          {conversation ? (
            <Link href="/perwalian-mhs-ifa" className={styles.detailPrimary}>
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
            onClick={() => conversation && setConversationSaved(accountId, !conversation.saved)}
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
