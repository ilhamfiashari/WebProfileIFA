"use client";

import { useT } from "@/i18n/client";
import type {
  AdminPerwalianChatLog,
  AdminPerwalianChatSettings,
  AdminPerwalianDocument,
  AdminPerwalianIssue,
  AdminPerwalianRequest,
} from "@/lib/adminApi";
import { AlertTriangle, FileText, History, SlidersHorizontal, Users } from "lucide-react";
import { useState } from "react";
import { PerwalianDocumentsPanel } from "./PerwalianDocumentsPanel";
import { PerwalianIssueList } from "./PerwalianIssueList";
import { PerwalianLogsTable } from "./PerwalianLogsTable";
import { PerwalianRequestList } from "./PerwalianRequestList";
import { PerwalianSettingsPanel } from "./PerwalianSettingsPanel";
import type { PerwalianAdminTab } from "./perwalian-admin-tab";

/**
 * One admin page for the whole Perwalian chatbot feature: who has access,
 * what it answers from, how it answers, and what students have asked —
 * tabbed instead of split across separate menu entries, so "Chatbot
 * Perwalian" in the sidebar is the single place to manage all of it.
 */
export function PerwalianAdminTabs({
  initialTab,
  pendingCount,
  requests,
  issues,
  documents,
  settings,
  logs,
}: {
  initialTab: PerwalianAdminTab;
  pendingCount: number;
  requests: AdminPerwalianRequest[];
  issues: AdminPerwalianIssue[];
  documents: AdminPerwalianDocument[];
  settings: AdminPerwalianChatSettings | null;
  logs: AdminPerwalianChatLog[];
}) {
  const t = useT();
  const [tab, setTab] = useState<PerwalianAdminTab>(initialTab);
  const newIssueCount = issues.filter((issue) => issue.status === "Baru").length;
  const openIssueCount = issues.filter((issue) => issue.status !== "Selesai").length;

  const tabs: {
    key: PerwalianAdminTab;
    label: string;
    icon: typeof Users;
    badge?: number;
  }[] = [
    { key: "mahasiswa", label: t("Mahasiswa"), icon: Users, badge: pendingCount || undefined },
    {
      key: "kendala",
      label: t("Kendala"),
      icon: AlertTriangle,
      badge: newIssueCount || undefined,
    },
    { key: "dokumen", label: t("Dokumen"), icon: FileText },
    { key: "pengaturan", label: t("Pengaturan"), icon: SlidersHorizontal },
    { key: "riwayat", label: t("Riwayat"), icon: History },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div
        className="grid grid-cols-5 gap-1 rounded-2xl border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-white/3 sm:flex"
        role="tablist"
      >
        {tabs.map(({ key, label, icon: Icon, badge }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            aria-label={label}
            title={label}
            onClick={() => setTab(key)}
            className={`relative flex min-w-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-2 py-2.5 text-sm font-medium transition-colors sm:justify-start sm:px-4 ${
              tab === key
                ? "bg-brand-50 text-brand-600 dark:bg-brand-500/15"
                : "text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {/* Full label from sm: up; below that, five full-word labels
             * never fit a phone-width bar, so it's icon-only there (still
             * reachable via aria-label/title) rather than clipping the
             * last tab. */}
            <span className="hidden truncate sm:inline">{label}</span>
            {badge ? (
              <span className="absolute -right-1 -top-1 rounded-full bg-error-50 px-1.5 py-0.5 text-[11px] font-semibold text-error-600 dark:bg-error-500/15 dark:text-error-400 sm:static">
                {badge}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        {tab === "mahasiswa" && (
          <>
            <div className="mb-4">
              <h2 className="font-semibold text-gray-800 dark:text-white/90">
                {t("Mahasiswa Perwalian")}
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {t("{count} pengajuan mahasiswa wali menunggu persetujuan.", {
                  count: pendingCount,
                })}
              </p>
            </div>
            <PerwalianRequestList items={requests} />
          </>
        )}

        {tab === "kendala" && (
          <>
            <div className="mb-4">
              <h2 className="font-semibold text-gray-800 dark:text-white/90">
                {t("Kendala Mahasiswa")}
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {t("{count} kendala belum selesai — cek dan beri tindak lanjut.", {
                  count: openIssueCount,
                })}
              </p>
            </div>
            <PerwalianIssueList items={issues} />
          </>
        )}

        {tab === "dokumen" && (
          <>
            <h2 className="mb-4 font-semibold text-gray-800 dark:text-white/90">
              {t("Dokumen Acuan")}
            </h2>
            <PerwalianDocumentsPanel initialDocuments={documents} />
          </>
        )}

        {tab === "pengaturan" && (
          <>
            <h2 className="mb-4 font-semibold text-gray-800 dark:text-white/90">
              {t("Pengaturan Chatbot")}
            </h2>
            <PerwalianSettingsPanel initial={settings} />
          </>
        )}

        {tab === "riwayat" && (
          <>
            <h2 className="mb-4 font-semibold text-gray-800 dark:text-white/90">
              {t("Pertanyaan Terbaru")}
            </h2>
            <PerwalianLogsTable logs={logs} t={t} />
          </>
        )}
      </div>
    </div>
  );
}
