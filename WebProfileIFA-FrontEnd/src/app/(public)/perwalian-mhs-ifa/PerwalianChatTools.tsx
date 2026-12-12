"use client";

import { useT } from "@/i18n/client";
import {
  BookOpen,
  Bookmark,
  CalendarDays,
  Check,
  ClipboardList,
  Copy,
  GraduationCap,
  MessageSquareText,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./PerwalianDashboard.module.css";
import {
  CHAT_STORAGE_EVENT,
  type StoredConversation,
  readConversation,
  removeConversation,
  setConversationSaved,
} from "./perwalianChatStorage";

export function PerwalianChatTools({ accountId }: { accountId: string }) {
  const t = useT();
  const [conversation, setConversation] = useState<StoredConversation | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refresh = useCallback(() => setConversation(readConversation(accountId)), [accountId]);

  useEffect(() => {
    refresh();
    window.addEventListener(CHAT_STORAGE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(CHAT_STORAGE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      if (deleteTimer.current) clearTimeout(deleteTimer.current);
    };
  }, [refresh]);

  const copyConversation = async () => {
    if (!conversation) return;
    const transcript = conversation.messages
      .map(
        (message) =>
          `${message.role === "user" ? t("Mahasiswa") : t("Asisten")}: ${message.content}`,
      )
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(transcript);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const deleteLocalConversation = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      if (deleteTimer.current) clearTimeout(deleteTimer.current);
      deleteTimer.current = setTimeout(() => setConfirmDelete(false), 4000);
      return;
    }
    removeConversation(accountId);
    window.location.reload();
  };

  return (
    <>
      <section className={styles.chatToolCard}>
        <div className={styles.chatToolHeading}>
          <span aria-hidden="true">
            <ClipboardList size={18} />
          </span>
          <div>
            <h2>{t("Ringkasan Percakapan")}</h2>
            <p>{t("Buat ringkasan poin penting dari percakapan aktif.")}</p>
          </div>
        </div>
        <button type="button" className={styles.chatToolOutlineButton} disabled>
          <MessageSquareText size={16} aria-hidden="true" />
          {t("Ringkasan belum tersedia")}
        </button>
      </section>

      <section className={styles.chatToolCard}>
        <h2>{t("Aksi Cepat")}</h2>
        <div className={styles.chatToolActions}>
          <button
            type="button"
            disabled={!conversation}
            onClick={() => conversation && setConversationSaved(accountId, !conversation.saved)}
          >
            <Bookmark
              size={17}
              fill={conversation?.saved ? "currentColor" : "none"}
              aria-hidden="true"
            />
            {conversation?.saved ? t("Hapus dari Tersimpan") : t("Simpan ke Chat Tersimpan")}
          </button>
          <button type="button" disabled={!conversation} onClick={() => void copyConversation()}>
            {copied ? (
              <Check size={17} aria-hidden="true" />
            ) : (
              <Copy size={17} aria-hidden="true" />
            )}
            {copied ? t("Percakapan disalin") : t("Salin Percakapan")}
          </button>
          <button
            type="button"
            disabled={!conversation}
            className={styles.chatToolDangerButton}
            onClick={deleteLocalConversation}
          >
            <Trash2 size={17} aria-hidden="true" />
            {confirmDelete ? t("Klik lagi untuk menghapus") : t("Hapus Percakapan")}
          </button>
        </div>
      </section>

      <section className={styles.chatToolCard}>
        <h2>{t("Topik Terkait")}</h2>
        <div className={styles.chatRelatedTopics}>
          <Link href="/perwalian-mhs-ifa?view=guide&filter=krs">
            <ClipboardList size={16} aria-hidden="true" />
            <span>{t("KRS")}</span>
          </Link>
          <Link href="/perwalian-mhs-ifa?view=guide&filter=schedule">
            <CalendarDays size={16} aria-hidden="true" />
            <span>{t("Jadwal Perkuliahan")}</span>
          </Link>
          <Link href="/perwalian-mhs-ifa?view=guide&filter=academic">
            <BookOpen size={16} aria-hidden="true" />
            <span>{t("Informasi Akademik")}</span>
          </Link>
          <Link href="/perwalian-mhs-ifa?view=guide&filter=advising">
            <GraduationCap size={16} aria-hidden="true" />
            <span>{t("Perwalian Akademik")}</span>
          </Link>
        </div>
      </section>
    </>
  );
}
