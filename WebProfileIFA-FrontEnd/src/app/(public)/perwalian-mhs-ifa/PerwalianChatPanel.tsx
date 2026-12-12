"use client";

import { useT } from "@/i18n/client";
import {
  Bookmark,
  Bot,
  Check,
  Copy,
  LockKeyhole,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import styles from "./PerwalianDashboard.module.css";
import {
  CHAT_STORAGE_EVENT,
  type ChatMessage,
  createConversation,
  readConversation,
  readConversations,
  removeConversation,
  renameConversation,
  selectConversation,
  writeConversation,
} from "./perwalianChatStorage";

// Assistant answers are Markdown (the system prompt now asks the model — and
// Mode 1's own citation dump doubles as — bullet lists, tables, and **bold**
// key points instead of an unbroken wall of text). Only `table` needs a
// custom renderer, to keep a wide table scrollable inside the narrow bubble
// instead of blowing out the layout; everything else is styled by the
// `.bubbleAssistant …` descendant rules in PerwalianDashboard.module.css.
// External links open in a new tab since the bubble itself isn't navigable.
const markdownComponents: Components = {
  table: ({ children }) => (
    <div className={styles.bubbleTableWrap}>
      <table className={styles.bubbleTable}>{children}</table>
    </div>
  ),
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  ),
};

function formatTime(at: number) {
  return new Date(at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function inferTopic(messages: ChatMessage[]) {
  const content = messages
    .map((message) => message.content)
    .join(" ")
    .toLocaleLowerCase();
  if (/\bkrs\b|sks|mata kuliah/.test(content)) return "krs";
  if (/jadwal|kelas|ruang|jam kuliah/.test(content)) return "schedule";
  if (/kendala|masalah|gagal|error|bentrok/.test(content)) return "issues";
  return "academic";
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
  accountId,
  userName,
  userPicture,
}: {
  accountId: string;
  userName?: string;
  userPicture?: string;
}) {
  const t = useT();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [historyReady, setHistoryReady] = useState(false);
  const [topicQuery, setTopicQuery] = useState("");
  const [conversationName, setConversationName] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState(
    () => [] as ReturnType<typeof readConversations>,
  );
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [draftTopicName, setDraftTopicName] = useState("");
  const [aiAvailable, setAiAvailable] = useState(false);
  const [preferredMode, setPreferredMode] = useState<"llm" | "search">("llm");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const conversationIdRef = useRef<string | null>(null);
  const messagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const conversation = readConversation(accountId);
    setMessages(conversation?.messages ?? []);
    setSaved(conversation?.saved ?? false);
    setConversationName(conversation?.title ?? "");
    setConversationId(conversation?.id ?? null);
    conversationIdRef.current = conversation?.id ?? null;
    setConversations(readConversations(accountId));
    setHistoryReady(true);
  }, [accountId]);

  // Whether the AI-vs-search-only toggle has anything to offer — the admin
  // may have Mode 2 off entirely, in which case there's no real choice and
  // the toggle stays hidden rather than offering a button that does nothing.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/perwalian/mode", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { aiAvailable: false }))
      .then((data: { aiAvailable?: boolean }) => {
        if (!cancelled) setAiAvailable(Boolean(data.aiAvailable));
      })
      .catch(() => {
        if (!cancelled) setAiAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const syncConversation = () => {
      const conversation = readConversation(accountId);
      setConversations(readConversations(accountId));
      setSaved(conversation?.saved ?? false);
      setConversationName(conversation?.title ?? "");
      if ((conversation?.id ?? null) !== conversationIdRef.current) {
        setMessages(conversation?.messages ?? []);
        setConversationId(conversation?.id ?? null);
        conversationIdRef.current = conversation?.id ?? null;
        setQuestion("");
        setError("");
      }
    };
    window.addEventListener(CHAT_STORAGE_EVENT, syncConversation);
    window.addEventListener("storage", syncConversation);
    return () => {
      window.removeEventListener(CHAT_STORAGE_EVENT, syncConversation);
      window.removeEventListener("storage", syncConversation);
    };
  }, [accountId]);

  useEffect(() => {
    if (!historyReady) return;
    const stored = writeConversation(accountId, messages, saved, conversationId, t("Chat"));
    if (stored && !conversationId) {
      setConversationId(stored.id);
      conversationIdRef.current = stored.id;
      setConversationName(stored.title);
    }
    setConversations(readConversations(accountId));
  }, [accountId, conversationId, historyReady, messages, saved, t]);

  // Jump straight to the newest message (question, answer, or the "typing…"
  // indicator) — this is the only part of the dashboard that scrolls, so a
  // fresh exchange should land in view without the visitor scrolling for it.
  // Older messages are still reachable by scrolling this box up manually.
  // biome-ignore lint/correctness/useExhaustiveDependencies: messages/sending are only re-run triggers, not read in the body
  useEffect(() => {
    const el = messagesRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, sending]);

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
        body: JSON.stringify({
          question: trimmed,
          ...(aiAvailable ? { preferredMode } : {}),
        }),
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

  const conversationTitle =
    conversationName ||
    messages.find((message) => message.role === "user")?.content ||
    t("Percakapan baru");
  const updatedAt = messages.at(-1)?.at;
  const topicLabels = {
    krs: t("KRS"),
    schedule: t("Jadwal"),
    issues: t("Kendala"),
    academic: t("Akademik"),
  };
  const suggestions = [
    t("Cara mengisi KRS bagaimana?"),
    t("Syarat pengambilan mata kuliah?"),
    t("Jadwal perwalian semester ini?"),
    t("Bagaimana jika mata kuliah bentrok?"),
  ];
  const topics = conversations
    .filter((conversation) => conversation.id !== conversationId)
    .map((conversation) => ({
      id: `conversation:${conversation.id}`,
      conversationId: conversation.id,
      title: conversation.title,
      category: t("Percakapan sebelumnya"),
      question: "",
      icon: MessageSquare,
      tone: styles.chatTopicBlue,
    }));
  const filteredTopics = topics.filter((topic) =>
    `${topic.title} ${topic.category} ${topic.question}`
      .toLocaleLowerCase()
      .includes(topicQuery.trim().toLocaleLowerCase()),
  );

  const beginRename = (id: string, title = "") => {
    setEditingTopicId(id);
    setDraftTopicName(title);
  };

  const cancelRename = () => {
    setEditingTopicId(null);
    setDraftTopicName("");
  };

  const saveTopicName = () => {
    const title = draftTopicName.trim();
    if (!editingTopicId || !title) return;
    if (editingTopicId === "active") {
      renameConversation(accountId, title, conversationId ?? undefined);
      setConversationName(title);
      setConversations(readConversations(accountId));
    } else if (editingTopicId.startsWith("conversation:")) {
      const id = editingTopicId.slice("conversation:".length);
      renameConversation(accountId, title, id);
      setConversations(readConversations(accountId));
    } else if (editingTopicId === "new") {
      const conversation = createConversation(accountId, title);
      if (!conversation) return;
      setHistoryReady(false);
      setConversationId(conversation.id);
      conversationIdRef.current = conversation.id;
      setConversationName(conversation.title);
      setMessages([]);
      setSaved(false);
      setError("");
      setQuestion("");
      setConversations(readConversations(accountId));
      setTopicQuery("");
      window.requestAnimationFrame(() => {
        setHistoryReady(true);
        textareaRef.current?.focus();
      });
    }
    cancelRename();
  };

  const openConversation = (id: string) => {
    const conversation = readConversation(accountId, id);
    if (!conversation || !selectConversation(accountId, id)) return;
    setHistoryReady(false);
    setConversationId(conversation.id);
    conversationIdRef.current = conversation.id;
    setConversationName(conversation.title);
    setMessages(conversation.messages);
    setSaved(conversation.saved);
    setQuestion("");
    setError("");
    setConversations(readConversations(accountId));
    window.requestAnimationFrame(() => {
      setHistoryReady(true);
      document.getElementById("perwalian-composer")?.focus();
    });
  };

  // The storage-change listener registered above (syncConversation) already
  // reacts to this — it re-reads the conversation list and, if the deleted
  // conversation was the active one, loads whatever removeConversation
  // promoted next (or clears to a blank conversation). No manual state
  // juggling needed here beyond firing the storage write itself.
  const deleteConversation = (id: string, title: string) => {
    if (
      !window.confirm(
        t('Hapus percakapan "{title}"? Riwayat chat ini akan hilang permanen.', { title }),
      )
    ) {
      return;
    }
    removeConversation(accountId, id);
  };

  const onTopicNameKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      saveTopicName();
    } else if (event.key === "Escape") {
      cancelRename();
    }
  };

  return (
    <div className={styles.chatWorkspace}>
      <aside className={styles.chatTopicSidebar} aria-label={t("Topik percakapan")}>
        <div className={styles.chatTopicSidebarHeader}>
          <h3>{t("Topik Percakapan")}</h3>
          <p>{t("Pilih topik untuk mulai bertanya.")}</p>
        </div>
        {editingTopicId === "new" ? (
          <div className={styles.chatTopicNewEditor}>
            <input
              autoFocus
              value={draftTopicName}
              onChange={(event) => setDraftTopicName(event.target.value)}
              onKeyDown={onTopicNameKeyDown}
              maxLength={60}
              placeholder={t("Nama topik baru")}
              aria-label={t("Nama topik baru")}
            />
            <button
              type="button"
              onClick={saveTopicName}
              disabled={!draftTopicName.trim()}
              aria-label={t("Simpan nama topik")}
              title={t("Simpan nama topik")}
            >
              <Check size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={cancelRename}
              aria-label={t("Batal ubah nama topik")}
              title={t("Batal ubah nama topik")}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={styles.chatNewTopicButton}
            onClick={() => beginRename("new")}
            disabled={conversations.length >= 50}
          >
            <Plus size={16} aria-hidden="true" />
            {t("Topik baru")}
          </button>
        )}
        <label className={styles.chatTopicSearch}>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={topicQuery}
            onChange={(event) => setTopicQuery(event.target.value)}
            placeholder={t("Cari topik...")}
            aria-label={t("Cari topik percakapan")}
          />
        </label>
        {conversationId && (
          <div className={styles.chatActiveTopic}>
            {editingTopicId === "active" ? (
              <div className={styles.chatTopicSelect}>
                <span className={styles.chatTopicIcon} aria-hidden="true">
                  <MessageSquare size={19} />
                </span>
                <span className={styles.chatTopicItemText}>
                  <strong>{t("Percakapan aktif")}</strong>
                  <input
                    autoFocus
                    className={styles.chatTopicNameInput}
                    value={draftTopicName}
                    onChange={(event) => setDraftTopicName(event.target.value)}
                    onKeyDown={onTopicNameKeyDown}
                    maxLength={60}
                    aria-label={t("Ubah nama topik")}
                  />
                </span>
              </div>
            ) : (
              <button
                type="button"
                className={styles.chatTopicSelect}
                onClick={() => textareaRef.current?.focus()}
              >
                <span className={styles.chatTopicIcon} aria-hidden="true">
                  <MessageSquare size={19} />
                </span>
                <span className={styles.chatTopicItemText}>
                  <strong>{t("Percakapan aktif")}</strong>
                  <span className={styles.chatActiveTopicName}>{conversationTitle}</span>
                </span>
              </button>
            )}
            {editingTopicId === "active" ? (
              <span className={styles.chatTopicEditActions}>
                <button
                  type="button"
                  onClick={saveTopicName}
                  disabled={!draftTopicName.trim()}
                  aria-label={t("Simpan nama topik")}
                  title={t("Simpan nama topik")}
                >
                  <Check size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={cancelRename}
                  aria-label={t("Batal ubah nama topik")}
                  title={t("Batal ubah nama topik")}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </span>
            ) : (
              <span className={styles.chatTopicItemActions}>
                <button
                  type="button"
                  className={styles.chatTopicRename}
                  onClick={() => beginRename("active", conversationTitle)}
                  aria-label={t("Ubah nama topik {name}", { name: conversationTitle })}
                  title={t("Ubah nama topik")}
                >
                  <Pencil size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={styles.chatTopicDelete}
                  onClick={() => deleteConversation(conversationId, conversationTitle)}
                  aria-label={t("Hapus topik {name}", { name: conversationTitle })}
                  title={t("Hapus topik")}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </span>
            )}
          </div>
        )}
        <div className={styles.chatTopicList}>
          {filteredTopics.length > 0 ? (
            filteredTopics.map((topic) => {
              const Icon = topic.icon;
              return (
                <div key={topic.id} className={styles.chatTopicItem}>
                  {editingTopicId === topic.id ? (
                    <div className={styles.chatTopicSelect}>
                      <span className={`${styles.chatTopicIcon} ${topic.tone}`} aria-hidden="true">
                        <Icon size={20} />
                      </span>
                      <span className={styles.chatTopicItemText}>
                        <input
                          autoFocus
                          className={styles.chatTopicNameInput}
                          value={draftTopicName}
                          onChange={(event) => setDraftTopicName(event.target.value)}
                          onKeyDown={onTopicNameKeyDown}
                          maxLength={60}
                          aria-label={t("Ubah nama topik")}
                        />
                        <small>{topic.category}</small>
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={styles.chatTopicSelect}
                      onClick={() => openConversation(topic.conversationId)}
                      disabled={sending}
                    >
                      <span className={`${styles.chatTopicIcon} ${topic.tone}`} aria-hidden="true">
                        <Icon size={20} />
                      </span>
                      <span className={styles.chatTopicItemText}>
                        <strong>{topic.title}</strong>
                        <small>{topic.category}</small>
                      </span>
                    </button>
                  )}
                  {editingTopicId === topic.id ? (
                    <span className={styles.chatTopicEditActions}>
                      <button
                        type="button"
                        onClick={saveTopicName}
                        disabled={!draftTopicName.trim()}
                        aria-label={t("Simpan nama topik")}
                        title={t("Simpan nama topik")}
                      >
                        <Check size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={cancelRename}
                        aria-label={t("Batal ubah nama topik")}
                        title={t("Batal ubah nama topik")}
                      >
                        <X size={15} aria-hidden="true" />
                      </button>
                    </span>
                  ) : (
                    <span className={styles.chatTopicItemActions}>
                      <button
                        type="button"
                        className={styles.chatTopicRename}
                        onClick={() => beginRename(topic.id, topic.title)}
                        aria-label={t("Ubah nama topik {name}", { name: topic.title })}
                        title={t("Ubah nama topik")}
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={styles.chatTopicDelete}
                        onClick={() => deleteConversation(topic.conversationId, topic.title)}
                        aria-label={t("Hapus topik {name}", { name: topic.title })}
                        title={t("Hapus topik")}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </span>
                  )}
                </div>
              );
            })
          ) : (
            <p className={styles.chatTopicNoResults}>{t("Tidak ada topik yang cocok.")}</p>
          )}
        </div>
      </aside>

      <div className={styles.chatConversation}>
        <div className={styles.chatConversationToolbar}>
          <span className={styles.chatConversationHeaderIcon} aria-hidden="true">
            <Bookmark size={20} />
          </span>
          <span className={styles.chatConversationHeaderText}>
            <strong>{conversationTitle}</strong>
            <small>
              {messages.length > 0 && <em>{topicLabels[inferTopic(messages)]}</em>}
              {updatedAt
                ? t("Terakhir diperbarui {time}", { time: formatTime(updatedAt) })
                : t("Percakapan baru")}
            </small>
          </span>
          <button
            type="button"
            className={saved ? styles.chatSaveButtonActive : ""}
            disabled={!historyReady || messages.length === 0}
            onClick={() => setSaved((current) => !current)}
            aria-label={saved ? t("Hapus dari chat tersimpan") : t("Simpan Chat")}
            title={saved ? t("Hapus dari chat tersimpan") : t("Simpan Chat")}
          >
            <Bookmark size={17} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
            <span>{saved ? t("Tersimpan") : t("Simpan")}</span>
          </button>
        </div>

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
          <div ref={messagesRef} className={styles.chatMessages}>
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
                      {isUser ? (
                        <p>{message.content}</p>
                      ) : (
                        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                          {message.content}
                        </ReactMarkdown>
                      )}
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
          {/* Only shown when the admin actually has AI mode configured —
           * otherwise there's no real choice to offer, just a button that
           * would silently do nothing. */}
          {aiAvailable && (
            <div className={styles.modeToggle} aria-label={t("Mode jawaban")}>
              <button
                type="button"
                aria-pressed={preferredMode === "llm"}
                className={`${styles.modeToggleButton} ${preferredMode === "llm" ? styles.modeToggleActive : ""}`}
                onClick={() => setPreferredMode("llm")}
              >
                <Sparkles size={13} aria-hidden="true" />
                {t("Jawaban AI")}
              </button>
              <button
                type="button"
                aria-pressed={preferredMode === "search"}
                className={`${styles.modeToggleButton} ${preferredMode === "search" ? styles.modeToggleActive : ""}`}
                onClick={() => setPreferredMode("search")}
              >
                <Search size={13} aria-hidden="true" />
                {t("Kutipan Dokumen")}
              </button>
            </div>
          )}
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
              id="perwalian-composer"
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
          <div className={styles.chatSuggestions} aria-label={t("Saran pertanyaan")}>
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={sending}
                onClick={() => {
                  setQuestion(suggestion);
                  textareaRef.current?.focus();
                }}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
