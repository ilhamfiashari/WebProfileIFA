"use client";

import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import type { AdminBackup } from "@/lib/adminApi";
import { AlertTriangle, X } from "lucide-react";
import { useState } from "react";

export function RestoreConfirmDialog({
  backup,
  onClose,
  onDone,
}: {
  backup: AdminBackup;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const [components, setComponents] = useState({
    database: backup.includesDatabase,
    files: backup.includesFiles,
  });
  const [confirmText, setConfirmText] = useState("");
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState("");

  const canConfirm =
    (components.database || components.files) && confirmText.trim() === backup.id;

  const handleRestore = async () => {
    if (!canConfirm) return;
    setRestoring(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/backups/${encodeURIComponent(backup.id)}/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(components),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to restore");
      }
      const data = (await res.json().catch(() => null)) as { restarting?: boolean } | null;
      if (data?.restarting) {
        window.alert(
          t(
            "Database sedang dipulihkan. Backend akan restart sebentar (±5 detik tidak dapat diakses), lalu halaman ini akan dimuat ulang.",
          ),
        );
      }
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to restore"));
      setRestoring(false);
    }
  };

  return (
    <div className="fixed inset-0 z-9999 flex items-center justify-center bg-gray-900/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-error-50 text-error-500 dark:bg-error-500/15 dark:text-error-400">
              <AlertTriangle className="h-4.5 w-4.5" />
            </span>
            <h3 className="text-sm font-bold text-gray-800 dark:text-white/90">
              {t("Konfirmasi Restore")}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t(
              "Ini akan MENIMPA data yang sedang berjalan dengan isi backup ini. Sebuah backup pengaman dari kondisi saat ini akan dibuat otomatis sebelum restore dimulai.",
            )}
          </p>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300">
              {t("Komponen yang dipulihkan")}
            </p>
            <label className="flex items-center gap-2 py-1 text-sm text-gray-700 dark:text-gray-300">
              <input
                type="checkbox"
                checked={components.database}
                disabled={!backup.includesDatabase}
                onChange={(e) => setComponents((prev) => ({ ...prev, database: e.target.checked }))}
                className="size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500 disabled:opacity-40"
              />
              {t("Database")}
              {!backup.includesDatabase && (
                <span className="text-xs text-gray-400">{t("(tidak tersedia di backup ini)")}</span>
              )}
            </label>
            <label className="flex items-center gap-2 py-1 text-sm text-gray-700 dark:text-gray-300">
              <input
                type="checkbox"
                checked={components.files}
                disabled={!backup.includesFiles}
                onChange={(e) => setComponents((prev) => ({ ...prev, files: e.target.checked }))}
                className="size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500 disabled:opacity-40"
              />
              {t("File upload")}
              {!backup.includesFiles && (
                <span className="text-xs text-gray-400">{t("(tidak tersedia di backup ini)")}</span>
              )}
            </label>
          </div>

          {components.database && (
            <div className="rounded-lg bg-warning-50 p-3 text-xs text-warning-700 dark:bg-warning-500/10 dark:text-warning-300">
              {t(
                "Memulihkan database akan me-restart backend (±5 detik situs tidak dapat diakses) agar perubahan terbaca.",
              )}
            </div>
          )}

          <div>
            <label htmlFor="restore-confirm-text" className="mb-1.5 block text-xs font-semibold text-gray-600 dark:text-gray-300">
              {t('Ketik ID backup untuk konfirmasi: "{id}"', { id: backup.id })}
            </label>
            <input
              id="restore-confirm-text"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={backup.id}
              className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 font-mono text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            />
          </div>

          {error && <p className="text-xs text-error-500">{error}</p>}

          <div className="mt-2 flex gap-2">
            <Button
              variant="danger"
              size="sm"
              className="flex-1"
              disabled={!canConfirm}
              loading={restoring}
              onClick={handleRestore}
            >
              {t("Restore Sekarang")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              {t("Cancel")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
