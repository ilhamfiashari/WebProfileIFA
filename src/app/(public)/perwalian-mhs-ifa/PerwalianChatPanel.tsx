"use client";

import { useT } from "@/i18n/client";
import {
  Bot,
  Check,
  Copy,
  LockKeyhole,
  MessageSquare,
  Paperclip,
  Send,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { useRef, useState } from "react";
import styles from "./PerwalianDashboard.module.css";

type ChatSource = { documentId: string; title: string; page: number | null };
type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  at: number;
} & ({ role: "user" } | { role: "assistant"; mode: "search" | "llm"; sources: ChatSource[] });

function formatTime(at: number) {
  return new Date(at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function initials(name?: string) {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be blocked (permissions, insecure context); the
      // button just stays in its normal state, nothing else to do about it.
    }
  };
  return (
    <button type="button" onClick={copy} className={styles.bubbleActionButton} title={label}>
      {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
    </button>
  );
}

export function PerwalianChatPanel({
  userName,
  userPicture,
}: {
  userName?: string;
  userPicture?: string;
}) {
  const t = useT();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const send = async () => {
    const trimmed = question.trim();
    if (!trimmed || sending) return;

    setMessages((current) => [...current, { role: "user", content: trimmed, at: Date.now() }]);
    setQuestion("");
    setSending(true);
    setError("");

    try {
      const res = await fetch("/api/perwalian/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(t(data?.message || "Pertanyaan gagal dikirim. Coba lagi."));
      }
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.answer,
          mode: data.mode,
          sources: data.sources ?? [],
          at: Date.now(),
        },
      ]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Pertanyaan gagal dikirim."));
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  };

  return (
    <>
      {messages.length === 0 ? (
        <div className={styles.emptyConversation}>
          <span className={styles.emptyIcon} aria-hidden="true">
            <MessageSquare size={25} />
          </span>
          <h2>{t("Mulai percakapan")}</h2>
          <p>
            {t(
              "Tanyakan seputar KRS, jadwal, atau kurikulum. Jawaban diambil dari dokumen perwalian resmi.",
            )}
          </p>
        </div>
      ) : (
        <div className={styles.chatMessages}>
          {messages.map((message, index) => {
            const isUser = message.role === "user";
            return (
              <div
                key={`${message.role}-${message.at}-${index}`}
                className={`${styles.bubbleRow} ${isUser ? styles.bubbleRowUser : ""}`}
              >
                {isUser ? (
                  <span className={styles.avatarUser} aria-hidden="true">
                    {userPicture ? (
                      // Google-hosted photo: a plain <img>, same convention as
                      // DashboardHeader, avoids next.config.mjs's image allow-list.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={userPicture} alt="" />
                    ) : (
                      initials(userName)
                    )}
                  </span>
                ) : (
                  <span className={styles.avatarBot} aria-hidden="true">
                    <Bot size={16} />
                  </span>
                )}

                <div className={styles.bubbleGroup}>
                  <span className={styles.bubbleTimestamp}>{formatTime(message.at)}</span>
                  <div
                    className={`${styles.bubble} ${isUser ? styles.bubbleUser : styles.bubbleAssistant}`}
                  >
                    {!isUser && (
                      <span className={styles.bubbleModeTag}>
                        {message.mode === "llm" ? t("Jawaban AI") : t("Kutipan Dokumen")}
                      </span>
                    )}
                    <p>{message.content}</p>
                    {!isUser && message.sources.length > 0 && (
                      <div className={styles.bubbleSources}>
                        {message.sources.map((source, sourceIndex) => (
                          <span
                            key={`${source.documentId}-${sourceIndex}`}
                            className={styles.bubbleSource}
                          >
                            {t("Sumber:")} {source.title}
                            {source.page ? " " : ""}
                            {source.page ? t("(hal. {page})", { page: source.page }) : ""}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  {!isUser && (
                    <div className={styles.bubbleActions}>
                      <CopyButton text={message.content} label={t("Salin jawaban")} />
                      <button
                        type="button"
                        disabled
                        className={styles.bubbleActionButton}
                        title={t("Penilaian jawaban belum tersedia")}
                      >
                        <ThumbsUp size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled
                        className={styles.bubbleActionButton}
                        title={t("Penilaian jawaban belum tersedia")}
                      >
                        <ThumbsDown size={14} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {sending && (
            <div className={styles.bubbleRow}>
              <span className={styles.avatarBot} aria-hidden="true">
                <Bot size={16} />
              </span>
              <div className={styles.bubbleGroup}>
                <div className={`${styles.bubble} ${styles.bubbleAssistant}`}>
                  <span className={styles.bubbleModeTag}>{t("Mengetik…")}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className={styles.composerArea}>
        <form
          className={styles.composerForm}
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <button
            type="button"
            disabled
            className={styles.attachButton}
            title={t("Lampiran belum tersedia")}
          >
            <Paperclip size={18} aria-hidden="true" />
          </button>
          <textarea
            ref={textareaRef}
            className={styles.composerInput}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t("Tulis pertanyaan Anda di sini...")}
            rows={1}
            maxLength={1000}
            disabled={sending}
          />
          <button
            type="submit"
            className={styles.sendButtonActive}
            disabled={sending || !question.trim()}
            aria-label={t("Kirim")}
          >
            <Send size={18} aria-hidden="true" />
          </button>
        </form>
        {error ? (
          <p className={styles.composerError}>{error}</p>
        ) : (
          <p>
            <LockKeyhole size={12} aria-hidden="true" style={{ verticalAlign: "-1px" }} />{" "}
            {t("Jawaban dibuat dari dokumen perwalian resmi, bukan dosen wali secara langsung.")}
          </p>
        )}
      </div>
    </>
  );
}
