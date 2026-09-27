"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import type { AdminPerwalianRequest } from "@/lib/adminApi";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function PerwalianRequestList({ items }: { items: AdminPerwalianRequest[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const decide = async (id: string, action: "approve" | "reject") => {
    if (action === "reject" && !window.confirm(t("Tolak pengajuan perwalian ini?"))) return;
    setBusy(id);
    setError("");
    try {
      const res = await fetch(`/api/admin/perwalian/requests/${id}/${action}`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal memproses pengajuan."));
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal memproses pengajuan."));
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-3">
      {error && <p className="text-sm text-error-500">{error}</p>}
      {items.length === 0 && (
        <p className="rounded-2xl border border-gray-200 bg-white px-5 py-14 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-white/3">
          {t("Belum ada pengajuan perwalian.")}
        </p>
      )}
      {items.map((item) => (
        <article
          key={item.id}
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3"
        >
          <div>
            <p className="font-semibold text-gray-800 dark:text-white/90">
              {item.nim} <span className="font-normal text-gray-500">· {item.email}</span>
            </p>
            <p className="mt-1 text-sm text-gray-500">
              {t("Angkatan {year}", { year: item.angkatan })} ·{" "}
              {item.sks == null ? t("SKS belum diisi") : t("{sks} SKS", { sks: item.sks })}
            </p>
            <p className="mt-1 text-xs text-gray-400">
              {new Intl.DateTimeFormat(intlTag(locale), {
                dateStyle: "medium",
                timeStyle: "short",
              }).format(new Date(item.createdAt))}
            </p>
          </div>
          {item.status === "Pending" ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => decide(item.id, "approve")}
                disabled={busy === item.id}
                className="rounded-lg bg-brand-500 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {busy === item.id ? t("Memproses…") : t("Setujui")}
              </button>
              <button
                type="button"
                onClick={() => decide(item.id, "reject")}
                disabled={busy === item.id}
                className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-600 dark:border-gray-700 dark:text-gray-300"
              >
                {t("Tolak")}
              </button>
            </div>
          ) : (
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${item.status === "Approved" ? "bg-success-50 text-success-600" : "bg-error-50 text-error-500"}`}
            >
              {item.status === "Approved" ? t("Disetujui") : t("Ditolak")}
            </span>
          )}
        </article>
      ))}
    </div>
  );
}
