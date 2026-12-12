"use client";

import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminPerwalianChatLog } from "@/lib/adminApi";
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  ExternalLink,
  FileText,
  MessageSquare,
  Search,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AdminTablePagination, useAdminTable } from "../_shared/AdminTableTools";

type Mode = AdminPerwalianChatLog["mode"];
type SortKey = "time" | "student" | "question";
type SortDir = "asc" | "desc";
type DateRange = "all" | "today" | "7d" | "30d";

// A registered perwalian student's campus email always has their NIM as a
// numeric run in the local part (assertPerwalianEmail enforces this on the
// way in — see perwalian.service.ts on the backend) — this mirrors that same
// derivation rather than guessing, and simply comes back empty for anything
// that isn't a campus address.
function nimFromEmail(email: string): string | null {
  return email.split("@")[0]?.match(/\d{8,}/)?.[0] ?? null;
}

function emailInitials(email: string) {
  const [local] = email.split("@");
  const parts = (local ?? "").split(/[._-]+/).filter(Boolean);
  const letters = (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "");
  return letters.toUpperCase() || "?";
}

type Source = { documentId: string; title: string; page: number | null };

function parseSources(sourcesJson: string): Source[] {
  try {
    const parsed = JSON.parse(sourcesJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function csvField(value: string | number) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function CopyButton({
  text,
  label,
  size = "sm",
}: {
  text: string;
  label?: string;
  size?: "sm" | "md";
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const box = size === "md" ? "h-8 w-8" : "h-6 w-6";
  const icon = size === "md" ? "size-4" : "size-3.5";
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          // Clipboard can be blocked (permissions, insecure context) — the
          // text is already on screen to copy by hand.
        }
      }}
      title={label ?? t(copied ? "Copied!" : "Copy")}
      className={`flex ${box} shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/5 dark:hover:text-gray-300`}
    >
      {copied ? (
        <Check className={`${icon} text-success-500`} />
      ) : (
        <Copy className={icon} />
      )}
    </button>
  );
}

function SortableHeader({
  label,
  sortKey,
  active,
  dir,
  onClick,
}: {
  label: string;
  sortKey: SortKey;
  active: SortKey;
  dir: SortDir;
  onClick: (key: SortKey) => void;
}) {
  const isActive = active === sortKey;
  return (
    <th className="px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400">
      <button
        type="button"
        onClick={() => onClick(sortKey)}
        className="inline-flex items-center gap-1 hover:text-gray-700 dark:hover:text-gray-200"
      >
        {label}
        {isActive && dir === "asc" ? (
          <ChevronUp className="size-3.5" />
        ) : (
          <ChevronDown className={`size-3.5 ${isActive ? "" : "opacity-40"}`} />
        )}
      </button>
    </th>
  );
}

export function PerwalianLogsTable({ logs }: { logs: AdminPerwalianChatLog[] }) {
  const t = useT();
  const locale = useLocale();
  const [modeFilter, setModeFilter] = useState<"all" | Mode>("all");
  const [dateRange, setDateRange] = useState<DateRange>("all");
  const [sortKey, setSortKey] = useState<SortKey>("time");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const modeLabel = (mode: Mode) => (mode === "llm" ? t("AI") : t("Kutipan"));

  const formatDateTime = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "medium", timeStyle: "short" }).format(
      new Date(value),
    );

  const dateFiltered = useMemo(() => {
    if (dateRange === "all") return logs;
    const days = dateRange === "today" ? 0 : dateRange === "7d" ? 7 : 30;
    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);
    return logs.filter((log) => new Date(log.createdAt) >= since);
  }, [logs, dateRange]);

  const filtered = useMemo(
    () => dateFiltered.filter((log) => modeFilter === "all" || log.mode === modeFilter),
    [dateFiltered, modeFilter],
  );

  const sorted = useMemo(() => {
    const factor = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortKey === "time") {
        return factor * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      }
      if (sortKey === "student") return factor * a.studentEmail.localeCompare(b.studentEmail);
      return factor * a.question.localeCompare(b.question);
    });
  }, [filtered, sortKey, sortDir]);

  const table = useAdminTable({
    items: sorted,
    searchText: (log) => `${log.studentEmail} ${nimFromEmail(log.studentEmail) ?? ""} ${log.question}`,
    sortOptions: [{ value: "default", label: msg("Default"), compare: () => 0 }],
    initialSort: "default",
  });

  const selected = logs.find((log) => log.id === selectedId) ?? null;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const exportCsv = () => {
    const header = [t("Waktu"), t("Mahasiswa"), "NIM", t("Pertanyaan"), t("Jawaban"), t("Mode")];
    const rows = sorted.map((log) => [
      formatDateTime(log.createdAt),
      log.studentEmail,
      nimFromEmail(log.studentEmail) ?? "",
      log.question,
      log.answer,
      modeLabel(log.mode),
    ]);
    const csv = [header, ...rows].map((row) => row.map(csvField).join(",")).join("\r\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `riwayat-percakapan-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-gray-800 dark:text-white/90">
            {t("Riwayat Percakapan")}
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t("Pantau pertanyaan mahasiswa dan sumber jawaban chatbot.")}
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-gray-300 px-3.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          <Download className="size-4" />
          {t("Ekspor Data")}
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            role="searchbox"
            value={table.query}
            onChange={(event) => table.setQuery(event.target.value)}
            placeholder={t("Cari nama mahasiswa, NIM, atau kata kunci pertanyaan...")}
            className="h-10 w-full rounded-lg border border-gray-300 bg-transparent pl-9 pr-3 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
        <select
          value={modeFilter}
          onChange={(event) => setModeFilter(event.target.value as typeof modeFilter)}
          aria-label={t("Filter mode jawaban")}
          className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
        >
          <option value="all">{t("Semua Mode")}</option>
          <option value="llm">{t("AI")}</option>
          <option value="search">{t("Kutipan")}</option>
        </select>
        <select
          value={dateRange}
          onChange={(event) => setDateRange(event.target.value as DateRange)}
          aria-label={t("Filter tanggal")}
          className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
        >
          <option value="all">{t("Semua Tanggal")}</option>
          <option value="today">{t("Hari Ini")}</option>
          <option value="7d">{t("7 Hari Terakhir")}</option>
          <option value="30d">{t("30 Hari Terakhir")}</option>
        </select>
        <button
          type="button"
          onClick={() => {
            table.setQuery("");
            setModeFilter("all");
            setDateRange("all");
          }}
          className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          <X className="size-4" />
          {t("Reset")}
        </button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed">
              <thead className="border-b border-gray-100 dark:border-gray-800">
                <tr>
                  <SortableHeader
                    label={t("Waktu")}
                    sortKey="time"
                    active={sortKey}
                    dir={sortDir}
                    onClick={toggleSort}
                  />
                  <SortableHeader
                    label={t("Mahasiswa")}
                    sortKey="student"
                    active={sortKey}
                    dir={sortDir}
                    onClick={toggleSort}
                  />
                  <SortableHeader
                    label={t("Pertanyaan")}
                    sortKey="question"
                    active={sortKey}
                    dir={sortDir}
                    onClick={toggleSort}
                  />
                  <th className="w-28 px-3 py-2 text-start text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Sumber Jawaban")}
                  </th>
                  <th className="w-20 px-3 py-2">
                    <span className="sr-only">{t("Aksi")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {table.visibleItems.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-14 text-center text-sm text-gray-500 dark:text-gray-400"
                    >
                      {logs.length === 0
                        ? t("Belum ada pertanyaan.")
                        : t("Tidak ada percakapan pada filter ini.")}
                    </td>
                  </tr>
                )}
                {table.visibleItems.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelectedId(log.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedId === log.id
                        ? "bg-brand-50 dark:bg-brand-500/10"
                        : "hover:bg-gray-50 dark:hover:bg-white/3"
                    }`}
                  >
                    <td className="px-3 py-3 text-xs text-gray-500 dark:text-gray-400">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-3 py-3 text-sm">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                          {emailInitials(log.studentEmail)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-gray-800 dark:text-white/90">
                            {log.studentEmail}
                          </p>
                          {nimFromEmail(log.studentEmail) && (
                            <p className="truncate text-xs text-gray-400">
                              {nimFromEmail(log.studentEmail)}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-sm text-gray-700 dark:text-gray-300">
                      <p className="truncate">{log.question}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          log.mode === "llm"
                            ? "bg-success-50 text-success-600 dark:bg-success-500/15"
                            : "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15"
                        }`}
                      >
                        {log.mode === "llm" ? (
                          <Bot className="size-3.5" />
                        ) : (
                          <FileText className="size-3.5" />
                        )}
                        {modeLabel(log.mode)}
                      </span>
                    </td>
                    <td className="px-3 py-3" onClick={(event) => event.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedId(log.id)}
                          title={t("Lihat Detail")}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                        >
                          <Eye className="size-4" />
                        </button>
                        <CopyButton text={log.question} label={t("Salin Pertanyaan")} size="md" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminTablePagination state={table} />
        </div>

        {/* Detail panel ------------------------------------------------- */}
        <div className="h-fit rounded-xl border border-gray-200 p-5 dark:border-gray-800">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="font-semibold text-gray-800 dark:text-white/90">
              {t("Detail Percakapan")}
            </h3>
            {selected && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label={t("Tutup")}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {!selected ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/5">
                <MessageSquare className="size-7" />
              </span>
              <p className="mt-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("Pilih percakapan untuk melihat detail.")}
              </p>
              <p className="text-xs text-gray-400">
                {t("Klik salah satu baris pada daftar riwayat di sebelah kiri.")}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  {t("Mahasiswa")}
                </p>
                <div className="mt-2 flex items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                    {emailInitials(selected.studentEmail)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-800 dark:text-white/90">
                      {selected.studentEmail}
                    </p>
                    {nimFromEmail(selected.studentEmail) && (
                      <p className="text-xs text-gray-400">{nimFromEmail(selected.studentEmail)}</p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  {t("Waktu")}
                </p>
                <p className="mt-1 text-gray-700 dark:text-gray-300">
                  {formatDateTime(selected.createdAt)}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                    {t("Pertanyaan")}
                  </p>
                  <CopyButton text={selected.question} />
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-gray-800 dark:text-white/90">
                  {selected.question}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                    {t("Jawaban Chatbot")}
                  </p>
                  <CopyButton text={selected.answer} />
                </div>
                {/* No @tailwindcss/typography plugin in this project (the
                 * public chat panel instead styles markdown output via its
                 * own CSS module) — these are the admin panel's own plain
                 * utilities targeting the rendered markdown's child tags. */}
                <div className="mt-1 max-w-none text-sm leading-relaxed text-gray-700 [&_a]:text-brand-600 [&_a]:underline [&_code]:rounded [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-xs [&_li]:mb-1 [&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 dark:text-gray-300 dark:[&_code]:bg-white/10">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{selected.answer}</ReactMarkdown>
                </div>
              </div>

              {parseSources(selected.sourcesJson).length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                    {t("Sumber Jawaban")}
                  </p>
                  <div className="mt-2 flex flex-col gap-2">
                    {parseSources(selected.sourcesJson).map((source, index) => {
                      const pageLabel =
                        source.page != null ? t("Halaman {page}", { page: source.page }) : null;
                      return (
                        <a
                          key={`${source.documentId}-${index}`}
                          href={`/api/admin/perwalian-chatbot/documents/${encodeURIComponent(source.documentId)}/file`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/5"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-brand-600 dark:text-brand-400">
                            <FileText className="size-3.5 shrink-0" />
                            <span className="truncate font-medium">
                              {source.title}
                              {pageLabel ? ` · ${pageLabel}` : ""}
                            </span>
                          </span>
                          <ExternalLink className="size-3.5 shrink-0 text-gray-400" />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  {t("Mode Jawaban")}
                </p>
                <span
                  className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    selected.mode === "llm"
                      ? "bg-success-50 text-success-600 dark:bg-success-500/15"
                      : "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15"
                  }`}
                >
                  {selected.mode === "llm" ? (
                    <Bot className="size-3.5" />
                  ) : (
                    <FileText className="size-3.5" />
                  )}
                  {modeLabel(selected.mode)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
