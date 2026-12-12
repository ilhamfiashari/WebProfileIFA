"use client";

import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import { useT } from "@/i18n/client";
import type { AdminBackup, AdminBackupSettings } from "@/lib/adminApi";
import { Calendar, HardDrive, Shield } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

const RETENTION_PRESETS = [7, 30, 90];
const FREQUENCIES: AdminBackupSettings["frequency"][] = ["daily", "weekly", "monthly"];
const FREQUENCY_LABEL: Record<AdminBackupSettings["frequency"], string> = {
  daily: "Harian",
  weekly: "Mingguan",
  monthly: "Bulanan",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[i]}`;
}

export function BackupSettingsCards({
  initial,
  backups,
}: {
  initial: AdminBackupSettings;
  backups: AdminBackup[];
}) {
  const t = useT();
  const router = useRouter();
  const [settings, setSettings] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const totalBytes = backups.reduce(
    (sum, b) => sum + (b.dbSizeBytes ?? 0) + (b.filesSizeBytes ?? 0),
    0,
  );

  const save = async (next: AdminBackupSettings) => {
    setSettings(next);
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/backups/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to save settings");
      }
      router.refresh();
    } catch (err) {
      setSettings(initial);
      setError(err instanceof Error ? err.message : t("Failed to save settings"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        <div className="mb-3 flex items-center gap-2">
          <Calendar className="h-4 w-4 text-gray-400" />
          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
            {t("Jadwal Backup Otomatis")}
          </p>
        </div>
        <p className="mb-3 text-xs text-gray-400">
          {t("Backup database dan file akan dibuat otomatis setiap hari pukul 02.00 sesuai frekuensi di bawah.")}
        </p>
        <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-gray-100 px-3 py-2 dark:border-gray-800">
          <span className="text-sm text-gray-700 dark:text-gray-300">{t("Aktifkan")}</span>
          <Switch
            label=""
            defaultChecked={settings.autoBackupEnabled}
            disabled={saving}
            onChange={(checked) => save({ ...settings, autoBackupEnabled: checked })}
          />
        </div>
        <div className="flex gap-2">
          {FREQUENCIES.map((f) => (
            <button
              key={f}
              type="button"
              disabled={saving}
              onClick={() => save({ ...settings, frequency: f })}
              className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-medium disabled:opacity-50 ${
                settings.frequency === f
                  ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-500 dark:bg-brand-500/10 dark:text-brand-300"
                  : "border-gray-200 text-gray-500 dark:border-gray-700 dark:text-gray-400"
              }`}
            >
              {t(FREQUENCY_LABEL[f])}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        <div className="mb-3 flex items-center gap-2">
          <Shield className="h-4 w-4 text-gray-400" />
          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">{t("Kebijakan Retensi")}</p>
        </div>
        <p className="mb-3 text-xs text-gray-400">
          {t("Backup yang lebih tua dari jangka waktu ini akan otomatis dihapus.")}
        </p>
        <div className="mb-3 flex gap-2">
          {RETENTION_PRESETS.map((days) => (
            <button
              key={days}
              type="button"
              disabled={saving}
              onClick={() => save({ ...settings, retentionDays: days })}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${
                settings.retentionDays === days
                  ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-500 dark:bg-brand-500/10 dark:text-brand-300"
                  : "border-gray-200 text-gray-500 dark:border-gray-700 dark:text-gray-400"
              }`}
            >
              {t("{days} hari", { days })}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-success-50 p-3 text-xs text-success-700 dark:bg-success-500/10 dark:text-success-400">
          <Shield className="h-3.5 w-3.5 shrink-0" />
          {t("Aktif: {days} hari — backup akan otomatis dihapus setelah melewati retensi ini.", {
            days: settings.retentionDays,
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        <div className="mb-3 flex items-center gap-2">
          <HardDrive className="h-4 w-4 text-gray-400" />
          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">{t("Penyimpanan")}</p>
        </div>
        <p className="text-2xl font-bold text-gray-800 dark:text-white/90">{formatBytes(totalBytes)}</p>
        <p className="mt-1 text-xs text-gray-400">
          {t("Total ukuran {count} backup tersimpan di disk lokal server.", { count: backups.length })}
        </p>
      </div>

      {error && (
        <div className="lg:col-span-3">
          <Alert variant="error" title={t("Gagal menyimpan")} message={error} />
        </div>
      )}
    </div>
  );
}
