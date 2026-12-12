"use client";

import { ExternalLink, Trash2 } from "lucide-react";
import { type Locale, intlTag } from "@/i18n/config";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MyThesisDocument } from "@/utils/api";
import { useLocale, useT } from "@/i18n/client";

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export function DokumenList({ items }: { items: MyThesisDocument[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorFor, setErrorFor] = useState<Record<string, string>>({});

  const handleDelete = async (document: MyThesisDocument) => {
    if (
      !window.confirm(
        t('Hapus dokumen "{name}"?', { name: document.title || t(document.category) }),
      )
    )
      return;
    setBusyId(document.id);
    try {
      const response = await fetch(`/api/thesis-documents/${document.id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Dokumen gagal dihapus."));
      }
      router.refresh();
    } catch (caught) {
      setErrorFor((current) => ({
        ...current,
        [document.id]: caught instanceof Error ? caught.message : t("Dokumen gagal dihapus."),
      }));
    } finally {
      setBusyId(null);
    }
  };

  if (items.length === 0) {
    return (
      <p className="mt-4 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        {t("Belum ada dokumen ditambahkan.")}
      </p>
    );
  }

  return (
    <ul className="mt-4 flex flex-col gap-3">
      {items.map((document) => (
        <li
          key={document.id}
          className="flex items-start justify-between gap-3 rounded-xl border border-border p-4 transition-colors hover:bg-muted/30"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              {document.category}
            </p>
            {document.title && (
              <p className="mt-1 text-sm font-medium text-foreground">{document.title}</p>
            )}
            <a
              href={document.driveLink}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t("Buka di Google Drive")}
            </a>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatDate(locale, document.createdAt)}
            </p>
            {errorFor[document.id] && (
              <p className="mt-1 text-xs text-red-600">{errorFor[document.id]}</p>
            )}
          </div>
          {document.thesisProgressId ? (
            <span className="shrink-0 text-xs text-muted-foreground">
              {t("Tercatat di riwayat")}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => handleDelete(document)}
              disabled={busyId === document.id}
              className="shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950"
              aria-label={t("Hapus dokumen")}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
