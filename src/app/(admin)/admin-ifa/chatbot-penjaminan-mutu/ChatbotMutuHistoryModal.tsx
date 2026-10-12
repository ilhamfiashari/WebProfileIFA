"use client";

import { intlTag } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";
import type { AdminQualityChatLog } from "@/lib/adminApi";
import * as Dialog from "@radix-ui/react-dialog";
import { Bot, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { MARKDOWN_CLASS } from "./ChatbotMutuChat";

export function ChatbotMutuHistoryModal({
  onClose,
  onRestore,
}: {
  onClose: () => void;
  onRestore: (log: AdminQualityChatLog) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [logs, setLogs] = useState<AdminQualityChatLog[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/quality-chatbot/logs?take=100", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<AdminQualityChatLog[]>) : Promise.reject()))
      .then((data) => {
        if (!cancelled) setLogs(data);
      })
      .catch(() => {
        if (!cancelled) setError(t("Riwayat gagal dimuat."));
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "medium", timeStyle: "short" }).format(
      new Date(value),
    );

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-99999 bg-gray-900/60" />
        <Dialog.Content className="fixed inset-4 z-99999 flex flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-gray-900 sm:inset-8 md:inset-x-24 md:inset-y-12">
          <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-gray-800">
            <Dialog.Title className="text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Riwayat Percakapan")}
            </Dialog.Title>
            <Dialog.Close
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
              aria-label={t("Tutup")}
            >
              <X className="size-4" />
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {error && <p className="text-sm text-error-500">{error}</p>}
            {!error && logs === null && (
              <p className="text-sm text-gray-400 dark:text-gray-500">{t("Memuat…")}</p>
            )}
            {!error && logs?.length === 0 && (
              <p className="text-sm text-gray-400 dark:text-gray-500">{t("Belum ada percakapan.")}</p>
            )}
            {logs && logs.length > 0 && (
              <ul className="flex flex-col gap-3">
                {logs.map((log) => (
                  <li key={log.id}>
                    <button
                      type="button"
                      onClick={() => onRestore(log)}
                      className="w-full rounded-xl border border-gray-200 p-4 text-left transition-colors hover:border-brand-300 hover:bg-brand-50/40 dark:border-gray-800 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2">
                          <User className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                          <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                            {log.question}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs text-gray-400 dark:text-gray-500">
                          {formatDate(log.createdAt)}
                        </span>
                      </div>
                      <div className="mt-2 flex items-start gap-2">
                        <Bot className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden="true" />
                        <div
                          className={`line-clamp-3 text-xs text-gray-500 dark:text-gray-400 ${MARKDOWN_CLASS}`}
                        >
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{log.answer}</ReactMarkdown>
                        </div>
                      </div>
                      <p className="mt-2 pl-6 text-xs text-gray-400 dark:text-gray-500">
                        {log.mode === "llm" ? t("Jawaban AI") : t("Kutipan Dokumen")}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
