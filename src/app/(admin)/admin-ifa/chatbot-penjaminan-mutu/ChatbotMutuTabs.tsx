"use client";

import { useT } from "@/i18n/client";
import type { AdminQualityChatSettings, AdminQualityDocument } from "@/lib/adminApi";
import { FileText, MessageSquare, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { ChatbotMutuChat } from "./ChatbotMutuChat";
import { ChatbotMutuDocumentsPanel } from "./ChatbotMutuDocumentsPanel";
import { ChatbotMutuSettingsPanel } from "./ChatbotMutuSettingsPanel";

type Tab = "chat" | "dokumen" | "pengaturan";

export function ChatbotMutuTabs({
  documents,
  settings,
}: {
  documents: AdminQualityDocument[];
  settings: AdminQualityChatSettings | null;
}) {
  const t = useT();
  const [tab, setTab] = useState<Tab>("chat");

  const tabs: { key: Tab; label: string; icon: typeof MessageSquare }[] = [
    { key: "chat", label: t("Chat"), icon: MessageSquare },
    { key: "dokumen", label: t("Dokumen"), icon: FileText },
    { key: "pengaturan", label: t("Pengaturan"), icon: SlidersHorizontal },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div
        className="inline-flex w-fit gap-1 rounded-2xl border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-white/3"
        role="tablist"
      >
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`flex items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === key
                ? "bg-brand-50 text-brand-600 dark:bg-brand-500/15"
                : "text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {tab === "chat" && <ChatbotMutuChat documents={documents} />}

      {tab === "dokumen" && (
        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <ChatbotMutuDocumentsPanel initialDocuments={documents} />
        </div>
      )}

      {tab === "pengaturan" && (
        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <h2 className="mb-4 font-semibold text-gray-800 dark:text-white/90">
            {t("Pengaturan Chatbot")}
          </h2>
          <ChatbotMutuSettingsPanel initial={settings} />
        </div>
      )}
    </div>
  );
}
