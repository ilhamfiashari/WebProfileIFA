"use client";

import Button from "@/components/ui/button/Button";
import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import type { AdminAnnouncement } from "@/lib/adminApi";
import { RichText } from "@/lib/rich-text";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Detail = {
  recipients: {
    id: string;
    emailStatus: string;
    student: { id: string; nim: string; name: string | null; email: string | null };
  }[];
};

const EMAIL_STATUS: Record<string, { label: string; className: string }> = {
  sent: { label: msg("Terkirim"), className: "text-success-600 dark:text-success-400" },
  skipped: { label: msg("Dilewati"), className: "text-gray-500" },
  failed: { label: msg("Gagal"), className: "text-error-600 dark:text-error-400" },
  pending: { label: msg("Menunggu"), className: "text-warning-600 dark:text-warning-400" },
};

export function AnnouncementHistory({ announcements }: { announcements: AdminAnnouncement[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(intlTag(locale), {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(new Date(value));
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Delivery runs in the background; keep the page fresh until it finishes.
  const anySending = announcements.some((item) => item.status === "sending");
  useEffect(() => {
    if (!anySending) return;
    const timer = window.setInterval(() => router.refresh(), 3000);
    return () => window.clearInterval(timer);
  }, [anySending, router]);

  const loadDetail = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/announcements/${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error();
      setDetail((await res.json()) as Detail);
    } catch {
      setDetail(null);
      setError(t("Rincian penerima tidak bisa dimuat."));
    }
  };

  const toggle = async (id: string) => {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    setDetail(null);
    setError("");
    await loadDetail(id);
  };

  const retry = async (id: string) => {
    setBusyId(id);
    setError("");
    try {
      const res = await fetch(`/api/admin/announcements/${encodeURIComponent(id)}/retry`, {
        method: "POST",
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setError(t("Gagal mengirim ulang. Coba lagi."));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (item: AdminAnnouncement) => {
    if (
      !window.confirm(
        t(
          'Hapus pengumuman "{title}"? Pengumuman hilang dari dashboard mahasiswa, tapi email yang sudah terkirim tidak bisa ditarik.',
          { title: item.title },
        ),
      )
    ) {
      return;
    }
    setBusyId(item.id);
    setError("");
    try {
      const res = await fetch(`/api/admin/announcements/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setError(t("Gagal menghapus pengumuman."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section id="riwayat-pengumuman" className="flex w-full scroll-mt-24 flex-col gap-3">
      <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
        {t("Riwayat pengumuman")}
      </h2>
      {error && <p className="text-sm text-error-600">{error}</p>}
      {announcements.length === 0 && (
        <p className="rounded-2xl border border-dashed border-gray-300 p-6 text-sm text-gray-500 dark:border-gray-700">
          {t("Belum ada pengumuman.")}
        </p>
      )}
      {announcements.map((item) => {
        const open = openId === item.id;
        return (
          <article
            key={item.id}
            className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-medium text-gray-800 dark:text-white/90">
                  {item.urgent && (
                    <span className="mr-2 rounded-full bg-error-50 px-2 py-0.5 text-xs font-semibold text-error-600 dark:bg-error-500/15 dark:text-error-400">
                      {t("PENTING")}
                    </span>
                  )}
                  {item.title}
                </h3>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {formatDate(item.createdAt)} ·{" "}
                  {item.audience === "all" ? t("Semua mahasiswa aktif") : t("Mahasiswa terpilih")} ·{" "}
                  {t("{count} penerima", { count: item.recipientCount })}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                  item.status === "sending"
                    ? "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400"
                    : "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400"
                }`}
              >
                {item.status === "sending" ? t("Mengirim…") : t("Selesai dikirim")}
              </span>
            </div>

            <RichText text={item.body} className="mt-3 text-sm text-gray-600 dark:text-gray-300" />

            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              {t(
                "Email: {sent} terkirim · {skipped} dilewati (email dinonaktifkan / tanpa alamat) · {failed} gagal",
                {
                  sent: item.counts.sent,
                  skipped: item.counts.skipped,
                  failed: item.counts.failed,
                },
              )}
              {item.counts.pending > 0 && (
                <> · {t("{count} menunggu", { count: item.counts.pending })}</>
              )}
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => toggle(item.id)}>
                {open ? t("Sembunyikan penerima") : t("Lihat penerima")}
              </Button>
              {item.counts.failed > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  loading={busyId === item.id}
                  onClick={() => retry(item.id)}
                >
                  {t("Kirim ulang yang gagal")}
                </Button>
              )}
              <Button
                size="sm"
                variant="danger"
                loading={busyId === item.id}
                onClick={() => remove(item)}
              >
                {t("Hapus")}
              </Button>
            </div>

            {open && (
              <ul className="mt-3 max-h-64 divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200 text-sm dark:divide-gray-800 dark:border-gray-700">
                {!detail && <li className="p-3 text-gray-500">{t("Memuat…")}</li>}
                {detail?.recipients.map((recipient) => {
                  const status = EMAIL_STATUS[recipient.emailStatus] ?? EMAIL_STATUS.pending;
                  return (
                    <li
                      key={recipient.id}
                      className="flex items-center justify-between gap-3 px-3 py-2"
                    >
                      <span className="min-w-0 truncate text-gray-800 dark:text-white/90">
                        {recipient.student.name || t("(tanpa nama)")}{" "}
                        <span className="text-gray-500">· {recipient.student.nim}</span>
                      </span>
                      <span className={`shrink-0 text-xs font-medium ${status.className}`}>
                        {t(status.label)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </article>
        );
      })}
    </section>
  );
}
