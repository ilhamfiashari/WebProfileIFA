"use client";

import Input from "@/components/form/input/InputField";
import { useT } from "@/i18n/client";
import { Link2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CollapsibleCard } from "./CollapsibleCard";

export const MAX_RELATED = 6;

type PostOption = { slug: string; title: string; published: boolean };

/** Pick up to six other articles to suggest at the end of this one. */
export function RelatedPostsCard({
  currentSlug,
  value,
  onChange,
  initialTitles,
}: {
  currentSlug: string;
  value: string[];
  onChange: (next: string[]) => void;
  /** Titles already known for the chosen slugs (from the loaded post). */
  initialTitles?: Record<string, string>;
}) {
  const t = useT();
  const [options, setOptions] = useState<PostOption[]>([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetch("/api/admin/posts")
      .then((res) => (res.ok ? res.json() : []))
      .then((list: PostOption[]) => setOptions(Array.isArray(list) ? list : []))
      .catch(() => setOptions([]));
  }, []);

  const titleOf = useMemo(() => {
    const known = new Map(options.map((option) => [option.slug, option.title]));
    return (slug: string) => known.get(slug) ?? initialTitles?.[slug] ?? slug;
  }, [options, initialTitles]);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return options
      .filter(
        (option) =>
          option.slug !== currentSlug &&
          !value.includes(option.slug) &&
          option.title.toLowerCase().includes(needle),
      )
      .slice(0, 6);
  }, [options, query, currentSlug, value]);

  return (
    <CollapsibleCard
      title={t("Artikel Terkait")}
      icon={<Link2 className="h-4 w-4" />}
      defaultOpen={value.length > 0}
    >
      <p className="mb-3 text-xs text-gray-400">
        {t("Dipilih manual. Kalau kosong, blog menyarankan artikel dengan tag yang sama.")}
      </p>
      {value.length > 0 && (
        <ul className="mb-3 flex flex-col gap-2">
          {value.map((slug) => (
            <li
              key={slug}
              className="flex items-center justify-between gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"
            >
              <span className="min-w-0 truncate">{titleOf(slug)}</span>
              <button
                type="button"
                onClick={() => onChange(value.filter((item) => item !== slug))}
                aria-label={t("Hapus artikel terkait {title}", { title: titleOf(slug) })}
                className="shrink-0 text-brand-400 hover:text-brand-600"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {value.length < MAX_RELATED ? (
        <>
          <Input
            value={query}
            placeholder={t("Cari judul artikel…")}
            aria-label={t("Cari judul artikel…")}
            onChange={(e) => setQuery(e.target.value)}
          />
          {matches.length > 0 && (
            <ul className="mt-2 overflow-hidden rounded-lg border border-gray-200 dark:border-gray-800">
              {matches.map((option) => (
                <li key={option.slug}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange([...value, option.slug]);
                      setQuery("");
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5"
                  >
                    <span className="min-w-0 truncate">{option.title}</span>
                    {!option.published && (
                      <span className="shrink-0 text-xs text-warning-600">{t("Draft")}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="text-xs text-gray-400">
          {t("Maksimal {n} artikel terkait.", { n: MAX_RELATED })}
        </p>
      )}
    </CollapsibleCard>
  );
}
