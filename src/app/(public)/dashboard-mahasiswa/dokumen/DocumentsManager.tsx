"use client";

import { Download, Eye, ExternalLink, History, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { MyThesisDocument } from "@/utils/api";

const CATEGORIES = [
  "Bab I - Pendahuluan",
  "Bab II - Tinjauan Pustaka",
  "Bab III - Metodologi",
  "Bab IV - Hasil dan Pembahasan",
  "Bab V - Penutup",
];

const STATUS_STYLES: Record<string, string> = {
  Disetujui: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
  "Perlu Revisi": "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  Menunggu: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
};

function StatusPill({ status }: { status: string }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status] ?? "bg-muted text-muted-foreground"}`}>
      {status}
    </span>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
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
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    if (!window.confirm("Hapus dokumen ini?")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/thesis-documents/${documentId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || "Dokumen gagal dihapus.");
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Dokumen gagal dihapus.");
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
        aria-label="Hapus dokumen"
        title="Hapus dokumen"
      >
        <Trash2 className="h-4 w-4" />
      </button>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function DocumentsManager({ items }: { items: MyThesisDocument[] }) {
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
          <h2 className="font-heading text-lg text-foreground">Daftar Dokumen TA</h2>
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
              {category} ({chipCount(category)})
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Belum ada dokumen di kategori ini.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">No</th>
                  <th className="px-4 py-3">Nama Dokumen</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Versi</th>
                  <th className="px-4 py-3">Tanggal Unggah</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item, index) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`cursor-pointer border-b border-border last:border-0 hover:bg-muted/30 ${
                      selected?.id === item.id ? "bg-primary/5" : index % 2 === 1 ? "bg-muted/20" : ""
                    }`}
                  >
                    <td className="px-4 py-3 text-muted-foreground">{filtered.length - index}</td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {item.title || item.category}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{item.category}</td>
                    <td className="px-4 py-3 text-muted-foreground">v{versions.get(item.id) ?? 1}</td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(item.createdAt)}</td>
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
                          aria-label="Buka di Google Drive"
                          title="Buka di Google Drive"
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
          <h2 className="mb-3 text-sm font-semibold text-foreground">Detail Dokumen</h2>
          {!selected ? (
            <p className="text-sm text-muted-foreground">Pilih dokumen untuk melihat detail.</p>
          ) : (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Eye className="h-4 w-4 shrink-0 text-primary" />
                {selected.title || selected.category}
              </p>
              <dl className="mt-3 flex flex-col gap-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Kategori</dt>
                  <dd className="text-right text-foreground">{selected.category}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Versi</dt>
                  <dd className="text-foreground">v{versions.get(selected.id) ?? 1}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Tanggal Unggah</dt>
                  <dd className="text-right text-foreground">{formatDateTime(selected.createdAt)}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd>
                    <StatusPill status={selected.status} />
                  </dd>
                </div>
                {selected.dosenNotes && (
                  <div>
                    <dt className="text-muted-foreground">Catatan Dosen</dt>
                    <dd className="mt-1 text-foreground">{selected.dosenNotes}</dd>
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
                Buka di Google Drive
              </a>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
            <History className="h-4 w-4 text-primary" />
            Riwayat Revisi
          </h2>
          {!selected || revisionHistory.length === 0 ? (
            <p className="text-xs text-muted-foreground">Belum ada riwayat untuk kategori ini.</p>
          ) : (
            <ol className="flex flex-col gap-3 border-l border-border pl-4">
              {revisionHistory.map((entry) => (
                <li key={entry.id} className="relative">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" />
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium text-foreground">{formatDateTime(entry.createdAt)}</span>
                    <StatusPill status={entry.status} />
                  </div>
                  {entry.dosenNotes && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{entry.dosenNotes}</p>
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
