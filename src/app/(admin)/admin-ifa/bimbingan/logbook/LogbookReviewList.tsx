"use client";

import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { Check, Download, Eye, RotateCcw, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AdminThesisLogbook } from "@/lib/adminApi";

function formatDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(intlTag(locale), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value));
}

export function LogbookReviewList({ items }: { items: AdminThesisLogbook[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<Record<string, string>>({});
  const review = async (item: AdminThesisLogbook, status: "Disetujui" | "Perlu Revisi") => {
    if (status === "Perlu Revisi" && !notes[item.id]?.trim()) {
      setError((old) => ({ ...old, [item.id]: t("Catatan revisi wajib diisi.") })); return;
    }
    setBusy(item.id); setError((old) => ({ ...old, [item.id]: "" }));
    try {
      const response = await fetch(`/api/admin/thesis-logbooks/${item.id}/review`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reviewNote: notes[item.id]?.trim() || undefined }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(t(body?.message || "Validasi logbook gagal."));
      router.refresh();
    } catch (caught) {
      setError((old) => ({ ...old, [item.id]: caught instanceof Error ? caught.message : t("Validasi logbook gagal.") }));
    } finally { setBusy(null); }
  };
  if (!items.length) return <p className="text-sm text-gray-500">{t("Belum ada pengajuan logbook.")}</p>;
  return <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-800"><table className="min-w-full text-sm"><thead className="bg-gray-50 text-left text-xs text-gray-500 dark:bg-white/5"><tr><th className="px-4 py-3">{t("Mahasiswa")}</th><th className="px-4 py-3">{t("Sesi")}</th><th className="px-4 py-3">{t("Diajukan")}</th><th className="px-4 py-3">{t("Status")}</th><th className="px-4 py-3">{t("Aksi")}</th></tr></thead><tbody>
    {items.map((item) => <tr key={item.id} className="border-t border-gray-100 align-top dark:border-gray-800"><td className="px-4 py-3 font-medium text-gray-800 dark:text-white/90"><div>{item.student.name || item.student.nim}</div><div className="text-xs font-normal text-gray-500">{item.student.nim}</div></td><td className="px-4 py-3">{item.sessionCount} {t("sesi")}</td><td className="px-4 py-3">{formatDate(locale, item.submittedAt)}</td><td className="px-4 py-3"><span className="rounded-full bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-700 dark:bg-white/10 dark:text-gray-200">{t(item.status)}</span>{item.reviewNote && <p className="mt-2 max-w-xs text-xs text-gray-500">{item.reviewNote}</p>}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-2"><button type="button" aria-label={t("Lihat Detail")} onClick={() => setOpen(open === item.id ? null : item.id)} className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"><Eye className="h-4 w-4" /></button>{item.status === "Disetujui" && <a aria-label={t("Unduh PDF")} href={`/api/admin/thesis-logbooks/${item.id}/pdf`} className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"><Download className="h-4 w-4" /></a>}{item.status === "Menunggu" && <><button type="button" aria-label={t("Disetujui")} disabled={busy === item.id} onClick={() => review(item, "Disetujui")} className="rounded-lg bg-emerald-600 p-2 text-white disabled:opacity-50"><Check className="h-4 w-4" /></button><button type="button" aria-label={t("Perlu Revisi")} disabled={busy === item.id} onClick={() => review(item, "Perlu Revisi")} className="rounded-lg bg-red-600 p-2 text-white disabled:opacity-50"><X className="h-4 w-4" /></button></>}</div>{open === item.id && <div className="mt-3 w-80 rounded-lg border border-gray-200 p-3 text-xs dark:border-gray-700"><p className="font-semibold">{item.snapshot.student.thesisTitle}</p><ol className="mt-2 list-decimal space-y-1 pl-4">{item.snapshot.sessions.map((session, index) => <li key={`${session.date}-${index}`}>{formatDate(locale, session.date)} — {session.activity}</li>)}</ol>{item.status === "Menunggu" && <><textarea value={notes[item.id] || ""} onChange={(event) => setNotes((old) => ({ ...old, [item.id]: event.target.value }))} placeholder={t("Catatan admin / revisi")} rows={2} className="mt-3 w-full rounded border border-gray-200 p-2 dark:border-gray-700" />{error[item.id] && <p className="mt-1 text-red-600">{error[item.id]}</p>}<p className="mt-2 flex items-center gap-1 text-gray-500"><RotateCcw className="h-3 w-3" />{t("Setujui hanya jika data sesi sudah sesuai.")}</p></>}</div>}</td></tr>)}
  </tbody></table></div>;
}
