"use client";

import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminPerwalianIssue } from "@/lib/adminApi";
import { Paperclip, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Status = AdminPerwalianIssue["status"];

const STATUS_LABELS: Record<Status, string> = {
  Baru: msg("Baru"),
  Diproses: msg("Diproses"),
  Selesai: msg("Selesai"),
};
const STATUSES = Object.keys(STATUS_LABELS) as Status[];

const STATUS_TONE: Record<Status, string> = {
  Baru: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-orange-400",
  Diproses: "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15",
  Selesai: "bg-success-50 text-success-600 dark:bg-success-500/15",
};

const CATEGORY_LABELS: Record<string, string> = {
  krs: msg("KRS"),
  schedule: msg("Jadwal"),
  lecturer: msg("Dosen"),
  system: msg("Sistem"),
  administration: msg("Administrasi"),
};

const PRIORITY_LABELS: Record<string, string> = {
  low: msg("Rendah"),
  medium: msg("Sedang"),
  high: msg("Tinggi"),
};

type Filter = "open" | Status | "all";

/**
 * Study issues ("kendala kuliah") reported by perwalian students, for the
 * admin to check and follow up: set a status and leave a note, both of which
 * the student sees on their own Kendala Kuliah page.
 */
export function PerwalianIssueList({ items }: { items: AdminPerwalianIssue[] }) {
  const t = useT();
  const [filter, setFilter] = useState<Filter>("open");

  const counts = {
    open: items.filter((item) => item.status !== "Selesai").length,
    Baru: items.filter((item) => item.status === "Baru").length,
    Diproses: items.filter((item) => item.status === "Diproses").length,
    Selesai: items.filter((item) => item.status === "Selesai").length,
    all: items.length,
  };
  const visible = items.filter((item) =>
    filter === "all" ? true : filter === "open" ? item.status !== "Selesai" : item.status === filter,
  );
  const filters: { key: Filter; label: string }[] = [
    { key: "open", label: t("Belum Selesai") },
    { key: "Baru", label: t("Baru") },
    { key: "Diproses", label: t("Diproses") },
    { key: "Selesai", label: t("Selesai") },
    { key: "all", label: t("Semua") },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        {filters.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              filter === key
                ? "bg-brand-500 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10"
            }`}
          >
            {label} ({counts[key]})
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-gray-200 bg-white px-5 py-14 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-white/3">
          {items.length === 0
            ? t("Belum ada kendala yang dilaporkan mahasiswa.")
            : t("Tidak ada kendala pada filter ini.")}
        </p>
      ) : (
        <div className="grid gap-3">
          {visible.map((item) => (
            <IssueCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

function IssueCard({ item }: { item: AdminPerwalianIssue }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [status, setStatus] = useState<Status>(item.status);
  const [note, setNote] = useState(item.adminNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const dirty = status !== item.status || note.trim() !== (item.adminNote ?? "");

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), { dateStyle: "medium", timeStyle: "short" }).format(
      new Date(value),
    );

  const save = async () => {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch(`/api/admin/perwalian/issues/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminNote: note }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyimpan tindak lanjut."));
      }
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal menyimpan tindak lanjut."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(t("Hapus laporan kendala ini beserta lampirannya?"))) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/perwalian/issues/${item.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menghapus laporan."));
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal menghapus laporan."));
      setBusy(false);
    }
  };

  return (
    <article className="grid gap-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3 lg:grid-cols-[minmax(0,1fr)_minmax(260px,340px)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[item.status]}`}
          >
            {t(STATUS_LABELS[item.status])}
          </span>
          <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600 dark:bg-white/5 dark:text-gray-300">
            {t(CATEGORY_LABELS[item.category] ?? item.category)}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              item.priority === "high"
                ? "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400"
                : "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-300"
            }`}
          >
            {t("Prioritas {level}", {
              level: t(PRIORITY_LABELS[item.priority] ?? item.priority),
            })}
          </span>
        </div>
        <h3 className="mt-2 font-semibold text-gray-800 dark:text-white/90">{item.title}</h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {item.nim} · {item.studentEmail} · {formatDate(item.createdAt)}
        </p>
        <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-700 dark:text-gray-300">
          {item.description}
        </p>
        {item.attachmentName && (
          <a
            href={`/api/admin/perwalian/issues/${item.id}/attachment`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex max-w-full items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-brand-600 hover:bg-gray-50 dark:border-gray-700 dark:text-brand-400 dark:hover:bg-white/5"
          >
            <Paperclip className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.attachmentName}</span>
          </a>
        )}
      </div>

      <div className="grid content-start gap-3 rounded-lg bg-gray-50 p-3 dark:bg-white/3">
        <label className="grid gap-1.5 text-xs font-medium text-gray-600 dark:text-gray-400">
          {t("Status tindak lanjut")}
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as Status)}
            disabled={busy}
            className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          >
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(STATUS_LABELS[value])}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-medium text-gray-600 dark:text-gray-400">
          {t("Catatan untuk mahasiswa")}
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            disabled={busy}
            maxLength={2000}
            rows={3}
            placeholder={t("Contoh: Sudah diteruskan ke bagian akademik, cek lagi besok.")}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </label>
        {error && <p className="text-xs text-error-500">{error}</p>}
        {saved && !dirty && (
          <p className="text-xs text-success-600">{t("Tindak lanjut tersimpan.")}</p>
        )}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            aria-label={t("Hapus")}
            title={t("Hapus")}
            className="rounded-lg p-2 text-gray-400 hover:bg-error-50 hover:text-error-500 disabled:opacity-50 dark:hover:bg-error-500/15"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={save}
            disabled={busy || !dirty}
            className="rounded-lg bg-brand-500 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {busy ? t("Menyimpan…") : t("Simpan")}
          </button>
        </div>
        {item.reviewedAt && (
          <p className="text-[11px] text-gray-400">
            {t("Terakhir ditindaklanjuti {date}", { date: formatDate(item.reviewedAt) })}
          </p>
        )}
      </div>
    </article>
  );
}
