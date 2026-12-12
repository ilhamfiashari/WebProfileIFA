"use client";

import { useT } from "@/i18n/client";

export default function GoogleSerpPreview({
  title,
  url,
  description,
}: {
  title: string;
  url: string;
  description: string;
}) {
  const t = useT();
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-800 dark:bg-white/3">
      <p className="mb-1 text-xs font-medium text-gray-500 dark:text-gray-400">
        {t("Preview di Google")}
      </p>
      <p className="truncate text-xs text-gray-600 dark:text-gray-400">{url}</p>
      <p className="truncate text-lg text-[#1a0dab] dark:text-[#8ab4f8]">
        {title || t("Judul postingan")}
      </p>
      <p className="line-clamp-2 text-sm text-gray-600 dark:text-gray-400">
        {description || t("Deskripsi akan muncul di sini.")}
      </p>
    </div>
  );
}
