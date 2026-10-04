import Badge from "@/components/ui/badge/Badge";
import { getT } from "@/i18n/server";
import {
  getPerwalianChatSettings,
  getPerwalianChatStats,
  listPerwalianChatLogs,
  listPerwalianDocuments,
  listPerwalianIssues,
  listPerwalianRequests,
} from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { ExternalLink, FileText, MessageSquare, User, UserPlus } from "lucide-react";
import Link from "next/link";
import { PerwalianAdminTabs } from "./PerwalianAdminTabs";
import { PERWALIAN_ADMIN_TABS, type PerwalianAdminTab } from "./perwalian-admin-tab";

function StatCard({
  icon: Icon,
  tone,
  label,
  value,
}: {
  icon: React.ElementType;
  tone: string;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${tone}`}>
        <Icon className="h-6 w-6" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
        <p className="text-3xl font-bold text-gray-800 dark:text-white/90">{value}</p>
      </div>
    </div>
  );
}

export default async function ChatbotPerwalianPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { t } = await getT();
  const token = await getAdminToken();
  const { tab: requestedTab } = await searchParams;

  const [documents, settings, stats, logs, requests, issues] = await Promise.all([
    listPerwalianDocuments(token!),
    getPerwalianChatSettings(token!),
    getPerwalianChatStats(token!),
    // The log list now has its own search/filter/pagination (client-side,
    // same as the other three tabs) rather than only ever showing the
    // latest 20 — this just needs enough rows loaded for that to work.
    listPerwalianChatLogs(token!, 500),
    listPerwalianRequests(token!),
    listPerwalianIssues(token!),
  ]);

  const pendingCount = requests.filter((request) => request.status === "Pending").length;
  const newIssueCount = issues.filter((issue) => issue.status === "Baru").length;
  const active = settings?.enabled && settings.hasApiKey;
  const initialTab: PerwalianAdminTab = PERWALIAN_ADMIN_TABS.includes(
    requestedTab as PerwalianAdminTab,
  )
    ? (requestedTab as PerwalianAdminTab)
    : pendingCount > 0
      ? "mahasiswa"
      : newIssueCount > 0
        ? "kendala"
        : "dokumen";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
            {t("Chatbot Perwalian")}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t(
              "Kelola akses mahasiswa, dokumen acuan, pengaturan AI, dan pantau pertanyaan — semua di satu tempat.",
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge size="sm" color={active ? "success" : "warning"}>
            {active ? t("Mode AI aktif") : t("Mode kutipan dokumen")}
          </Badge>
          <Link
            href="/perwalian-mhs-ifa"
            target="_blank"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-3 text-sm font-medium text-gray-700 ring-1 ring-gray-300 ring-inset hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/5"
          >
            {t("Lihat Chat Publik")}
            <ExternalLink className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={UserPlus}
          tone="bg-error-50 text-error-600 dark:bg-error-500/15"
          label={t("Pengajuan Tertunda")}
          value={pendingCount}
        />
        <StatCard
          icon={FileText}
          tone="bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15"
          label={t("Dokumen Terindeks")}
          value={documents.filter((doc) => doc.status === "Ready").length}
        />
        <StatCard
          icon={MessageSquare}
          tone="bg-brand-50 text-brand-600 dark:bg-brand-500/15"
          label={t("Pertanyaan Hari Ini")}
          value={stats.questionsToday}
        />
        <StatCard
          icon={User}
          tone="bg-success-50 text-success-600 dark:bg-success-500/15"
          label={t("Mahasiswa Aktif")}
          value={stats.uniqueStudents}
        />
      </div>

      <PerwalianAdminTabs
        initialTab={initialTab}
        pendingCount={pendingCount}
        requests={requests}
        issues={issues}
        documents={documents}
        settings={settings}
        logs={logs}
      />
    </div>
  );
}
