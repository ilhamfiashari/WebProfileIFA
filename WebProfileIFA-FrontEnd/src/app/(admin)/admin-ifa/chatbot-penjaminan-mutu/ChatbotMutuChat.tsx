"use client";

import { useT } from "@/i18n/client";
import type { AdminQualityChatLog, AdminQualityDocument } from "@/lib/adminApi";
import {
  Bot,
  ChevronRight,
  FileCode,
  FileSpreadsheet,
  FileText,
  History,
  Lightbulb,
  Link2,
  Paperclip,
  Send,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ChatbotMutuHistoryModal } from "./ChatbotMutuHistoryModal";

type Message = {
  id: string;
  role: "user" | "bot";
  text: string;
};

type DocType = "pdf" | "docx" | "xlsx" | "md" | "link";

const DOC_TONE: Record<DocType, { icon: React.ElementType; className: string }> = {
  pdf: { icon: FileText, className: "bg-error-50 text-error-600 dark:bg-error-500/15" },
  docx: {
    icon: FileText,
    className: "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15",
  },
  xlsx: {
    icon: FileSpreadsheet,
    className: "bg-success-50 text-success-600 dark:bg-success-500/15",
  },
  md: { icon: FileCode, className: "bg-warning-50 text-warning-600 dark:bg-warning-500/15" },
  link: { icon: Link2, className: "bg-brand-50 text-brand-600 dark:bg-brand-500/15" },
};

function toDocType(sourceType: AdminQualityDocument["sourceType"]): DocType {
  if (
    sourceType === "pdf" ||
    sourceType === "docx" ||
    sourceType === "xlsx" ||
    sourceType === "md"
  ) {
    return sourceType;
  }
  return "link";
}

// Minimal Markdown styling via Tailwind child selectors — no typography
// plugin installed in this project, and the answers are short enough that a
// handful of rules covers lists/tables/bold without pulling one in.
export const MARKDOWN_CLASS =
  "[&_p]:mb-2 last:[&_p]:mb-0 [&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1 [&_strong]:font-semibold [&_table]:my-2 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-gray-200 [&_td]:border [&_td]:border-gray-200 [&_th]:px-2 [&_td]:px-2 [&_th]:py-1 [&_td]:py-1 dark:[&_th]:border-gray-700 dark:[&_td]:border-gray-700";

export function ChatbotMutuChat({ documents }: { documents: AdminQualityDocument[] }) {
  const t = useT();
  const composerId = useId();
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: messages/sending are only re-run triggers, not read in the body
  useEffect(() => {
    const el = messagesRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, sending]);

  const fillComposer = (value: string) => {
    setQuestion(value);
    textareaRef.current?.focus();
  };

  const send = async () => {
    const trimmed = question.trim();
    if (!trimmed || sending) return;

    setMessages((current) => [...current, { id: `user-${Date.now()}`, role: "user", text: trimmed }]);
    setQuestion("");
    setSending(true);
    setError("");

    try {
      const res = await fetch("/api/admin/quality-chatbot/ask", {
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
        { id: `bot-${Date.now()}`, role: "bot", text: data.answer as string },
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

  const suggestions = [
    t("Contoh dokumen SPMI"),
    t("Persiapan akreditasi"),
    t("Indikator mutu"),
    t("Template laporan AMI"),
    t("Perbedaan LAM & BAN-PT"),
  ];

  const topics = [
    t("Apa itu SPMI?"),
    t("Bagaimana alur akreditasi program studi?"),
    t("Contoh dokumen standar mutu"),
    t("Template laporan AMI"),
    t("Perbedaan LAM dan BAN-PT"),
    t("Cara mengisi borang akreditasi"),
  ];

  const relatedDocuments = documents.filter(
    (doc) => doc.published && doc.status === "Ready",
  );

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <div className="flex h-[70vh] flex-col rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3 xl:col-span-2">
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-5 py-4 dark:border-gray-800">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold text-gray-800 dark:text-white/90">
                {t("Chatbot Penjaminan Mutu")}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                <span className="h-2 w-2 rounded-full bg-success-500" aria-hidden="true" />
                {t("Online")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 ring-1 ring-gray-300 ring-inset hover:bg-gray-50 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/5"
          >
            <History className="h-4 w-4" aria-hidden="true" />
            {t("Riwayat Chat")}
          </button>
        </div>

        <div ref={messagesRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Static greeting — real UI copy, not a stand-in for backend data,
           * so it's shown unconditionally rather than seeded into state. */}
          <div className="flex items-end gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
              <Bot className="h-4 w-4" />
            </span>
            <div
              className={`max-w-[80%] rounded-2xl rounded-bl-sm bg-gray-100 px-4 py-3 text-sm text-gray-700 dark:bg-white/5 dark:text-gray-300 ${MARKDOWN_CLASS}`}
            >
              <p>{t("Halo! Saya asisten AI Penjaminan Mutu.")}</p>
              <p className="mt-2">{t("Saya siap membantu menjawab pertanyaan Anda terkait:")}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>{t("SPMI (Sistem Penjaminan Mutu Internal)")}</li>
                <li>{t("Akreditasi Program Studi (LAM, BAN-PT)")}</li>
                <li>{t("Instrumen dan borang akreditasi")}</li>
                <li>{t("Dokumen mutu (kebijakan, manual, standar, formulir)")}</li>
                <li>{t("Monitoring dan evaluasi mutu")}</li>
                <li>{t("Pelaporan dan tindak lanjut mutu")}</li>
                <li>{t("dan topik lainnya seputar penjaminan mutu.")}</li>
              </ul>
              <p className="mt-2">
                {t(
                  "Silakan ketik pertanyaan Anda atau pilih salah satu contoh pertanyaan di bawah ini.",
                )}
              </p>
            </div>
          </div>

          {messages.map((message) => {
            const isUser = message.role === "user";
            return (
              <div
                key={message.id}
                className={`flex items-end gap-2.5 ${isUser ? "flex-row-reverse" : ""}`}
              >
                {!isUser && (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                    <Bot className="h-4 w-4" />
                  </span>
                )}
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${
                    isUser
                      ? "rounded-br-sm bg-brand-500 text-white"
                      : `rounded-bl-sm bg-gray-100 text-gray-700 dark:bg-white/5 dark:text-gray-300 ${MARKDOWN_CLASS}`
                  }`}
                >
                  {isUser ? (
                    <p>{message.text}</p>
                  ) : (
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.text}</ReactMarkdown>
                  )}
                </div>
              </div>
            );
          })}
          {sending && (
            <div className="flex items-end gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                <Bot className="h-4 w-4" />
              </span>
              <div className="rounded-2xl rounded-bl-sm bg-gray-100 px-4 py-3 text-sm text-gray-500 dark:bg-white/5 dark:text-gray-400">
                {t("Mengetik…")}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-gray-200 p-4 dark:border-gray-800">
          <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <button
              type="button"
              disabled
              title={t("Lampiran belum tersedia")}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-gray-400 ring-1 ring-gray-300 ring-inset disabled:cursor-not-allowed dark:ring-gray-700"
            >
              <Paperclip className="h-4 w-4" aria-hidden="true" />
            </button>
            <textarea
              id={composerId}
              ref={textareaRef}
              rows={1}
              maxLength={1000}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder={t("Tanyakan sesuatu tentang penjaminan mutu...")}
              disabled={sending}
              className="h-10 flex-1 resize-none rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 outline-none placeholder:text-gray-400 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:text-white/90"
            />
            <button
              type="submit"
              disabled={sending || !question.trim()}
              aria-label={t("Kirim")}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-500 text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
          {error ? (
            <p className="mt-2 text-xs text-error-500">{error}</p>
          ) : (
            <p className="mt-2 text-xs text-gray-400 dark:text-gray-500">
              {t(
                "Jawaban akan dibuat dari dokumen penjaminan mutu resmi setelah chatbot terhubung ke AI.",
              )}
            </p>
          )}
          <p className="mt-3 text-xs font-medium text-gray-500 dark:text-gray-400">
            {t("Contoh pertanyaan:")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={sending}
                onClick={() => fillComposer(suggestion)}
                className="rounded-full border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400">
              <Lightbulb className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold text-gray-800 dark:text-white/90">
                {t("Topik Populer")}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("Pertanyaan yang sering diajukan oleh pengguna lain.")}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-1">
            {topics.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => fillComposer(topic)}
                className="flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5"
              >
                {topic}
                <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-blue-light-400">
              <FileText className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold text-gray-800 dark:text-white/90">
                {t("Dokumen Terkait")}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("Akses cepat ke dokumen penting penjaminan mutu.")}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-1">
            {relatedDocuments.length === 0 ? (
              <p className="px-1 py-2 text-xs text-gray-400">
                {t("Belum ada dokumen.")}
              </p>
            ) : (
              relatedDocuments.map((doc) => {
                const tone = DOC_TONE[toDocType(doc.sourceType)];
                const Icon = tone.icon;
                return (
                  <div
                    key={doc.id}
                    className="flex items-center gap-3 rounded-lg px-1 py-2.5 text-sm"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone.className}`}
                    >
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-gray-700 dark:text-gray-200">
                        {doc.title}
                      </p>
                      <p className="text-xs text-gray-400">
                        {toDocType(doc.sourceType).toUpperCase()} · {doc.chunkCount}{" "}
                        {t("bagian")}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {showHistory && (
        <ChatbotMutuHistoryModal
          onClose={() => setShowHistory(false)}
          onRestore={(log: AdminQualityChatLog) => {
            setMessages([
              { id: `history-user-${log.id}`, role: "user", text: log.question },
              { id: `history-bot-${log.id}`, role: "bot", text: log.answer },
            ]);
            setShowHistory(false);
          }}
        />
      )}
    </div>
  );
}
