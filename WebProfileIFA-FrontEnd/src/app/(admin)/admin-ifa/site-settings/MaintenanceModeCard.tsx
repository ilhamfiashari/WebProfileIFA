"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { useState } from "react";

type MaintenanceSettings = {
  enabled: boolean;
  message: string;
  endAt: string | null;
  adminBypass: boolean;
};

/** "2026-10-16T20:00:00.000Z" <-> the local value a <input type="datetime-local"> needs/produces. */
function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromLocalInputValue(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function MaintenanceModeCard({ initial }: { initial: MaintenanceSettings }) {
  const t = useT();
  const [settings, setSettings] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof MaintenanceSettings>(key: K, value: MaintenanceSettings[K]) =>
    setSettings((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch("/api/admin/site-settings/maintenance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyimpan pengaturan maintenance."));
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : t("Gagal menyimpan pengaturan maintenance."),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">{t("Mode Maintenance")}</p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t(
              "Mode ini akan membatasi akses publik ke situs untuk sementara waktu saat Anda melakukan pemeliharaan atau pembaruan. Pengunjung akan melihat halaman maintenance.",
            )}
          </p>
        </div>
        {saved && <span className="text-xs font-medium text-success-500">{t("Tersimpan ✓")}</span>}
      </div>

      {error && <Alert variant="error" title={t("Gagal menyimpan")} message={error} />}

      <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 px-4 py-3 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <Switch
            key={settings.enabled ? "on" : "off"}
            label={t("Aktifkan mode maintenance")}
            defaultChecked={settings.enabled}
            onChange={(checked) => set("enabled", checked)}
          />
        </div>
        <Badge size="sm" color={settings.enabled ? "success" : "light"}>
          {settings.enabled ? t("Aktif") : t("Nonaktif")}
        </Badge>
      </div>

      <div>
        <Label htmlFor="maintenance-message">{t("Pesan halaman maintenance")}</Label>
        <TextArea
          rows={3}
          value={settings.message}
          onChange={(value) => set("message", value)}
        />
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t("Pesan ini akan ditampilkan kepada pengunjung saat mode maintenance aktif.")}
        </p>
      </div>

      <div className="max-w-xs">
        <Label htmlFor="maintenance-end-at">{t("Jadwal berakhir (opsional)")}</Label>
        <Input
          id="maintenance-end-at"
          type="datetime-local"
          value={toLocalInputValue(settings.endAt)}
          onChange={(e) => set("endAt", fromLocalInputValue(e.target.value))}
        />
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t(
            "Waktu ini ditampilkan ke pengunjung sebagai perkiraan selesai. Begitu waktunya lewat, mode maintenance mati otomatis. Kosongkan jika tidak ada jadwal; maintenance baru akan berhenti saat Anda mematikannya secara manual.",
          )}
        </p>
      </div>

      <label className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
        <input
          type="checkbox"
          checked={settings.adminBypass}
          onChange={(e) => set("adminBypass", e.target.checked)}
          className="mt-0.5 size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
        />
        <span>
          {t("Izinkan admin tetap mengakses situs")}
          <br />
          <span className="text-xs text-gray-400">
            {t("Admin yang sedang login tetap bisa mengakses situs seperti biasa saat mode maintenance aktif.")}
          </span>
        </span>
      </label>

      <div>
        <Button size="sm" loading={saving} onClick={save}>
          {t("Simpan Pengaturan")}
        </Button>
      </div>
    </div>
  );
}
