"use client";

import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { useState } from "react";

// Keys must match the backend's MAIN_MENU_KEYS (site-settings/menu-keys.ts).
const LABELS: Record<string, string> = {
  about: msg("About me"),
  education: msg("Education"),
  courses: msg("Course"),
  calendar: msg("Calendar"),
  supervision: msg("Supervision Monitoring"),
  perwalian: msg("Perwalian"),
  research: msg("Portal Research"),
  "virtual-lab": msg("Virtual Lab"),
  skills: msg("Interest"),
  projects: msg("Projects"),
  blogs: msg("Blogs"),
  contact: msg("Contact"),
};

const arrow =
  "rounded-md px-2.5 py-1 text-xs font-medium text-gray-600 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-40 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/5";

export function MenuOrderCard({ initial }: { initial: string[] }) {
  const t = useT();
  const [order, setOrder] = useState<string[]>(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const move = (from: number, to: number) => {
    setDone(false);
    setOrder((current) => {
      const next = [...current];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setError("");
    setDone(false);
    try {
      const response = await fetch("/api/admin/site-settings/menu-order", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
        throw new Error(t(message || "Gagal menyimpan urutan menu."));
      }
      setSaved(order);
      setDone(true);
      setTimeout(() => setDone(false), 2500);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal menyimpan urutan menu."));
    } finally {
      setSaving(false);
    }
  };

  const changed = order.join() !== saved.join();

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <div>
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">{t("Urutan Menu")}</p>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t(
            "Posisi 1 berada di paling kiri navigasi, dan seterusnya ke kanan. Menu yang disembunyikan di atas tetap tidak tampil, tapi tetap menyimpan posisinya.",
          )}
        </p>
      </div>

      {error && <Alert variant="error" title={t("Gagal menyimpan")} message={error} />}

      <ol className="flex flex-col gap-2">
        {order.map((key, index) => (
          <li
            key={key}
            className="flex items-center gap-3 rounded-lg border border-gray-100 px-4 py-2.5 dark:border-gray-800"
          >
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
              {index + 1}
            </span>
            <span className="flex-1 text-sm font-medium text-gray-700 dark:text-gray-300">
              {t(LABELS[key] ?? key)}
            </span>
            <button
              type="button"
              className={arrow}
              disabled={index === 0 || saving}
              onClick={() => move(index, index - 1)}
              aria-label={t("Geser ke kiri")}
            >
              ↑
            </button>
            <button
              type="button"
              className={arrow}
              disabled={index === order.length - 1 || saving}
              onClick={() => move(index, index + 1)}
              aria-label={t("Geser ke kanan")}
            >
              ↓
            </button>
          </li>
        ))}
      </ol>

      <div className="flex items-center gap-3">
        <Button size="sm" loading={saving} disabled={!changed} onClick={save}>
          {t("Simpan Urutan")}
        </Button>
        {done && <span className="text-xs font-medium text-success-500">{t("Tersimpan ✓")}</span>}
      </div>
    </div>
  );
}
