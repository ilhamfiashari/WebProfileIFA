"use client";

import { CustomMDX } from "@/components/mdx";
import Button from "@/components/ui/button/Button";
import { useLocale, useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { intlTag } from "@/i18n/config";
import { History, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type RevisionRow = {
  id: string;
  title: string;
  source: string;
  label: string | null;
  createdAt: string;
  size: number;
};

type RevisionFull = RevisionRow & { summary: string; content: string; image: string | null };

export type RestoredPost = {
  title: string;
  summary: string;
  content: string;
  image: string | null;
};

const SOURCE_LABEL: Record<string, string> = {
  autosave: msg("Simpan otomatis"),
  manual: msg("Disimpan"),
  initial: msg("Versi awal"),
  restore: msg("Dipulihkan"),
};

/** The history of a post: read an earlier version and bring it back. */
export function VersionHistoryDrawer({
  slug,
  open,
  onClose,
  onRestored,
}: {
  slug: string;
  open: boolean;
  onClose: () => void;
  onRestored: (post: RestoredPost) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [rows, setRows] = useState<RevisionRow[] | null>(null);
  const [selected, setSelected] = useState<RevisionFull | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await fetch(`/api/admin/posts/${encodeURIComponent(slug)}/revisions`);
      if (!res.ok) throw new Error();
      setRows(await res.json());
    } catch {
      setRows([]);
      setError(t("Gagal memuat riwayat versi."));
    }
  }, [slug, t]);

  useEffect(() => {
    if (!open) return;
    setSelected(null);
    void load();
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, load, onClose]);

  const view = async (row: RevisionRow) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(
        `/api/admin/posts/${encodeURIComponent(slug)}/revisions/${encodeURIComponent(row.id)}`,
      );
      if (!res.ok) throw new Error();
      setSelected(await res.json());
    } catch {
      setError(t("Gagal memuat versi ini."));
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (!selected) return;
    if (
      !window.confirm(
        t("Pulihkan versi ini? Versi yang sekarang tetap tersimpan di riwayat dan bisa dipulihkan lagi."),
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch(
        `/api/admin/posts/${encodeURIComponent(slug)}/revisions/${encodeURIComponent(selected.id)}/restore`,
        { method: "POST" },
      );
      if (!res.ok) throw new Error();
      const post = await res.json();
      onRestored({
        title: post.title,
        summary: post.summary,
        content: post.content,
        image: post.image ?? null,
      });
      onClose();
    } catch {
      setError(t("Gagal memulihkan versi ini."));
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  const when = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(new Date(value));

  return (
    <div className="fixed inset-0 z-99999 flex justify-end bg-black/40" onClick={onClose} role="presentation">
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t("Riwayat Versi")}
        onClick={(event) => event.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-xl dark:bg-gray-900"
      >
        <header className="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-gray-800">
          <h2 className="flex items-center gap-2 text-base font-semibold text-gray-800 dark:text-white/90">
            <History className="h-4 w-4 text-brand-500" aria-hidden /> {t("Riwayat Versi")}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("Tutup")}
            className="rounded-md p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {error && <p className="px-5 pt-3 text-sm text-error-500">{error}</p>}

        {selected ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-5 py-3 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-sm font-medium text-brand-500 hover:text-brand-600"
              >
                ← {t("Semua versi")}
              </button>
              <Button type="button" size="sm" loading={busy} onClick={restore}>
                {t("Pulihkan versi ini")}
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <p className="text-xs text-gray-400">{when(selected.createdAt)}</p>
              <h3 className="mt-1 text-xl font-bold text-gray-800 dark:text-white/90">{selected.title}</h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{selected.summary}</p>
              <div className="mt-4 text-sm text-gray-700 dark:text-gray-300">
                <CustomMDX source={selected.content} />
              </div>
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {rows === null ? (
              <p className="text-sm text-gray-400">{t("Memuat…")}</p>
            ) : rows.length === 0 ? (
              <p className="text-sm text-gray-400">{t("Belum ada versi tersimpan.")}</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {rows.map((row, index) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() => view(row)}
                      disabled={busy}
                      className="w-full rounded-lg border border-gray-200 px-4 py-3 text-left hover:bg-gray-50 disabled:opacity-60 dark:border-gray-800 dark:hover:bg-white/5"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-gray-800 dark:text-white/90">
                          {when(row.createdAt)}
                        </span>
                        {index === 0 && (
                          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                            {t("Terbaru")}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
                        {row.label && row.source === "manual" ? t(row.label) : t(SOURCE_LABEL[row.source] ?? "Disimpan")}
                        {" · "}
                        {t("{count} karakter", { count: row.size.toLocaleString(intlTag(locale)) })}
                      </span>
                      <span className="mt-1 block truncate text-xs text-gray-400">{row.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
