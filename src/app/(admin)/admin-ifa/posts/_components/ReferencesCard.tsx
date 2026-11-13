"use client";

import Input from "@/components/form/input/InputField";
import { useT } from "@/i18n/client";
import { BookOpen, Plus, Trash2 } from "lucide-react";
import { CollapsibleCard } from "./CollapsibleCard";

export type PostReference = { title: string; authors: string; year: string; url: string };

export const MAX_REFERENCES = 50;
export const emptyReference = (): PostReference => ({ title: "", authors: "", year: "", url: "" });

/** The reference list as the form holds it, from the shape the API returns. */
export function toFormReferences(
  list: { title: string; authors?: string; year?: string; url?: string }[] | undefined,
): PostReference[] {
  return (list ?? []).map((item) => ({
    title: item.title,
    authors: item.authors ?? "",
    year: item.year ?? "",
    url: item.url ?? "",
  }));
}

/** What is sent to the API: blank rows dropped, empty optional fields left out. */
export function toPayloadReferences(list: PostReference[]) {
  return list
    .filter((item) => item.title.trim() !== "")
    .map((item) => ({
      title: item.title.trim(),
      ...(item.authors.trim() ? { authors: item.authors.trim() } : {}),
      ...(/^\d{4}$/.test(item.year.trim()) ? { year: item.year.trim() } : {}),
      ...(/^https?:\/\//i.test(item.url.trim()) ? { url: item.url.trim() } : {}),
    }));
}

export function ReferencesCard({
  value,
  onChange,
}: {
  value: PostReference[];
  onChange: (next: PostReference[]) => void;
}) {
  const t = useT();
  const update = (index: number, patch: Partial<PostReference>) =>
    onChange(value.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  return (
    <CollapsibleCard
      title={t("Referensi & Sitasi")}
      icon={<BookOpen className="h-4 w-4" />}
      defaultOpen={value.length > 0}
      badge={
        value.length > 0 ? (
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500 dark:bg-white/10 dark:text-gray-400">
            {value.length}
          </span>
        ) : null
      }
    >
      <p className="mb-3 text-xs text-gray-400">
        {t("Sumber yang dikutip. Tampil sebagai daftar Referensi di akhir artikel.")}
      </p>
      <ol className="flex flex-col gap-3">
        {value.map((item, index) => (
          <li
            // biome-ignore lint: rows have no stable id; order is the identity here
            key={index}
            className="rounded-lg border border-gray-200 p-3 dark:border-gray-800"
          >
            <div className="flex flex-col gap-2">
              <Input
                value={item.title}
                placeholder={t("Judul sumber")}
                aria-label={t("Judul sumber")}
                onChange={(e) => update(index, { title: e.target.value.slice(0, 300) })}
              />
              <Input
                value={item.authors}
                placeholder={t("Penulis")}
                aria-label={t("Penulis")}
                onChange={(e) => update(index, { authors: e.target.value.slice(0, 300) })}
              />
              <div className="flex gap-2">
                <div className="w-24 shrink-0">
                  <Input
                    value={item.year}
                    placeholder={t("Tahun")}
                    aria-label={t("Tahun")}
                    onChange={(e) => update(index, { year: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <Input
                    value={item.url}
                    placeholder="https://…"
                    aria-label={t("Tautan")}
                    onChange={(e) => update(index, { url: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onChange(value.filter((_, i) => i !== index))}
              className="mt-2 flex items-center gap-1 text-xs font-medium text-error-500 hover:text-error-600"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden /> {t("Hapus referensi")}
            </button>
          </li>
        ))}
      </ol>
      {value.length < MAX_REFERENCES && (
        <button
          type="button"
          onClick={() => onChange([...value, emptyReference()])}
          className="mt-3 flex items-center gap-1 text-sm font-medium text-brand-500 hover:text-brand-600"
        >
          <Plus className="h-4 w-4" aria-hidden /> {t("Tambah referensi")}
        </button>
      )}
    </CollapsibleCard>
  );
}
