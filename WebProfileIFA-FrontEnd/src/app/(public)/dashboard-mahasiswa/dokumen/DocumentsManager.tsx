"use client";

import { Download, Eye, ExternalLink, History, Trash2 } from "lucide-react";
import { type Locale, intlTag } from "@/i18n/config";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { MyThesisDocument } from "@/utils/api";
import { useLocale, useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { NoteMarkdown } from "@/components/notes/NoteMarkdown";

const CATEGORIES = [
  "Bab I - Pendahuluan",
  "Bab II - Tinjauan Pustaka",
  "Bab III - Metodologi",
  msg("Bab IV - Hasil dan Pembahasan"),
  "Bab V - Penutup",
];

const STATUS_STYLES: Record<string, string> = {
  Disetujui: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
  "Perlu Revisi": "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  Menunggu: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
};

function StatusPill({ status }: { status: string }) {
  const t = useT();
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status] ?? "bg-muted text-muted-foreground"}`}
    >
      {t(status)}
    </span>
  );
}

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function formatDateTime(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(value));
}

/** Nothing in this system stores an actual version number — this is the
 * Nth document uploaded within its own category, chronologically, which is
 * the honest equivalent given every resubmission is just a new row. */
function versionsByCategory(items: MyThesisDocument[]): Map<string, number> {
  const byCategory = new Map<string, MyThesisDocument[]>();
  for (const item of items) {
    const list = byCategory.get(item.category) ?? [];
    list.push(item);
    byCategory.set(item.category, list);
  }
  const versions = new Map<string, number>();
  for (const list of byCategory.values()) {
    const ordered = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    ordered.forEach((item, index) => versions.set(item.id, index + 1));
  }
  return versions;
}

function DeleteButton({ documentId }: { documentId: string }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    if (!window.confirm(t("Hapus dokumen ini?"))) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/thesis-documents/${documentId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Dokumen gagal dihapus."));
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Dokumen gagal dihapus."));
      setBusy(false);
    }
  };

  return (
    <div className="inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={handleDelete}
        disabled={busy}
        className="rounded-lg p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950"
        aria-label={t("Hapus dokumen")}
        title={t("Hapus dokumen")}
      >
        <Trash2 className="h-4 w-4" />
      </button>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function DocumentsManager({ items }: { items: MyThesisDocument[] }) {
  const t = useT();
  const locale = useLocale();
  const [categoryFilter, setCategoryFilter] = useState("Semua");
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.id ?? null);

  const versions = useMemo(() => versionsByCategory(items), [items]);

  const filtered = useMemo(() => {
    const list =
      categoryFilter === "Semua" ? items : items.filter((item) => item.category === categoryFilter);
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [items, categoryFilter]);

  const selected = items.find((item) => item.id === selectedId) ?? filtered[0] ?? null;

  const revisionHistory = useMemo(() => {
    if (!selected) return [];
    return [...items]
      .filter((item) => item.category === selected.category)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [items, selected]);

  const chipCount = (category: string) =>
    category === "Semua" ? items.length : items.filter((item) => item.category === category).length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
      <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-heading text-lg text-foreground">{t("Daftar Dokumen TA")}</h2>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {["Semua", ...CATEGORIES].map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setCategoryFilter(category)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                categoryFilter === category
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              {t(category)} ({chipCount(category)})
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            {t("Belum ada dokumen di kategori ini.")}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">{t("No")}</th>
                  <th className="px-4 py-3">{t("Nama Dokumen")}</th>
                  <th className="px-4 py-3">{t("Kategori")}</th>
                  <th className="px-4 py-3">{t("Versi")}</th>
                  <th className="px-4 py-3">{t("Tanggal Unggah")}</th>
                  <th className="px-4 py-3">{t("Status")}</th>
                  <th className="px-4 py-3">{t("Aksi")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item, index) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`cursor-pointer border-b border-border last:border-0 hover:bg-muted/30 ${
                      selected?.id === item.id
                        ? "bg-primary/5"
                        : index % 2 === 1
                          ? "bg-muted/20"
                          : ""
                    }`}
                  >
                    <td className="px-4 py-3 text-muted-foreground">{filtered.length - index}</td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {item.title || t(item.category)}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{t(item.category)}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      v{versions.get(item.id) ?? 1}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatDate(locale, item.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={item.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div
                        className="flex items-center gap-1"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <a
                          href={item.driveLink}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                          aria-label={t("Buka di Google Drive")}
                          title={t("Buka di Google Drive")}
                        >
                          <Download className="h-4 w-4" />
                        </a>
                        {!item.thesisProgressId && <DeleteButton documentId={item.id} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-6">
        <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-foreground">{t("Detail Dokumen")}</h2>
          {!selected ? (
            <p className="text-sm text-muted-foreground">
              {t("Pilih dokumen untuk melihat detail.")}
            </p>
          ) : (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Eye className="h-4 w-4 shrink-0 text-primary" />
                {selected.title || t(selected.category)}
              </p>
              <dl className="mt-3 flex flex-col gap-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">{t("Kategori")}</dt>
                  <dd className="text-right text-foreground">{t(selected.category)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">{t("Versi")}</dt>
                  <dd className="text-foreground">v{versions.get(selected.id) ?? 1}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">{t("Tanggal Unggah")}</dt>
                  <dd className="text-right text-foreground">
                    {formatDateTime(locale, selected.createdAt)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">{t("Status")}</dt>
                  <dd>
                    <StatusPill status={selected.status} />
                  </dd>
                </div>
                {selected.dosenNotes && (
                  <div>
                    <dt className="text-muted-foreground">{t("Catatan Dosen")}</dt>
                    <dd className="mt-1 text-foreground">
                      <NoteMarkdown value={selected.dosenNotes} />
                    </dd>
                  </div>
                )}
              </dl>
              <a
                href={selected.driveLink}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {t("Buka di Google Drive")}
              </a>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
            <History className="h-4 w-4 text-primary" />
            {t("Riwayat Revisi")}
          </h2>
          {!selected || revisionHistory.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {t("Belum ada riwayat untuk kategori ini.")}
            </p>
          ) : (
            <ol className="flex flex-col gap-3 border-l border-border pl-4">
              {revisionHistory.map((entry) => (
                <li key={entry.id} className="relative">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" />
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium text-foreground">
                      {formatDateTime(locale, entry.createdAt)}
                    </span>
                    <StatusPill status={entry.status} />
                  </div>
                  {entry.dosenNotes && (
                    <NoteMarkdown
                      value={entry.dosenNotes}
                      className="mt-0.5 text-xs text-muted-foreground"
                    />
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
