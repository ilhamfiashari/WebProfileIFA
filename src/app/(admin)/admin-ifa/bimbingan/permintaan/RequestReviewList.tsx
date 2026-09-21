"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminThesisStudentRequest } from "@/lib/adminApi";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

const STATUS_BADGE: Record<string, string> = {
  Pending: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
  Approved: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
  Rejected: "bg-error-50 text-error-500 dark:bg-error-500/15 dark:text-error-400",
};

const STATUS_LABEL: Record<string, string> = {
  Pending: msg("Menunggu"),
  Approved: msg("Disetujui"),
  Rejected: msg("Ditolak"),
};

const FILTERS: { value: "all" | AdminThesisStudentRequest["status"]; label: string }[] = [
  { value: "all", label: msg("Semua") },
  { value: "Pending", label: msg("Menunggu") },
  { value: "Approved", label: msg("Disetujui") },
  { value: "Rejected", label: msg("Ditolak") },
];

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function RequestCard({ item }: { item: AdminThesisStudentRequest }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [reason, setReason] = useState("");

  const handleApprove = async () => {
    if (
      !window.confirm(
        t('Setujui pendaftaran "{name}" ({nim})? Mahasiswa akan bisa login setelah ini.', {
          name: item.name,
          nim: item.nim,
        }),
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/thesis-students/requests/${item.id}/approve`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyetujui permintaan."));
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal menyetujui permintaan."));
      setBusy(false);
    }
  };

  const handleReject = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/thesis-students/requests/${item.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() || undefined }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menolak permintaan."));
      }
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal menolak permintaan."));
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border border-gray-200 p-4 dark:border-gray-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-semibold text-gray-800 dark:text-white/90">
            {item.name} <span className="font-normal text-gray-500">({item.nim})</span>
          </p>
          <p className="text-sm text-gray-500">{item.email}</p>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{item.thesisTitle}</p>
          <p className="mt-2 text-xs text-gray-400">
            {t("Diajukan {date}", { date: formatDate(locale, item.createdAt) })}
          </p>
          {item.status === "Rejected" && item.rejectionReason && (
            <p className="mt-1 text-xs text-gray-500">
              {t("Alasan: {reason}", { reason: item.rejectionReason })}
            </p>
          )}
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_BADGE[item.status] ?? ""}`}
        >
          {STATUS_LABEL[item.status] ?? item.status}
        </span>
      </div>

      {item.status === "Pending" && (
        <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
          {showReject ? (
            <div className="grid gap-2">
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={2}
                placeholder={t("Alasan penolakan (opsional)...")}
                className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              />
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleReject}
                  disabled={busy}
                  className="rounded-lg bg-error-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-error-600 disabled:opacity-50"
                >
                  {busy ? t("Memproses…") : t("Konfirmasi Tolak")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowReject(false)}
                  disabled={busy}
                  className="text-xs font-semibold text-gray-500 hover:text-gray-700"
                >
                  {t("Batal")}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleApprove}
                disabled={busy}
                className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
              >
                {busy ? t("Memproses…") : t("Terima")}
              </button>
              <button
                type="button"
                onClick={() => setShowReject(true)}
                disabled={busy}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
              >
                {t("Tolak")}
              </button>
            </div>
          )}
          {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        </div>
      )}
    </div>
  );
}

export function RequestReviewList({ items }: { items: AdminThesisStudentRequest[] }) {
  const t = useT();
  const locale = useLocale();
  const [filter, setFilter] = useState<"all" | AdminThesisStudentRequest["status"]>("Pending");

  const visible = useMemo(
    () => (filter === "all" ? items : items.filter((item) => item.status === filter)),
    [items, filter],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setFilter(option.value)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              filter === option.value
                ? "bg-brand-500 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10"
            }`}
          >
            {t(option.label)}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {visible.length === 0 && (
          <p className="rounded-2xl border border-gray-200 bg-white px-5 py-14 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-white/3 dark:text-gray-400">
            {t("Tidak ada permintaan pendaftaran.")}
          </p>
        )}
        {visible.map((item) => (
          <RequestCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
