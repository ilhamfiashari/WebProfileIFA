"use client";

import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import { useT } from "@/i18n/client";
import { useState } from "react";

export function AccessibilitySettingsCard({ initial }: { initial: boolean }) {
  const t = useT();
  const [enabled, setEnabled] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleToggle = async (checked: boolean) => {
    const previous = enabled;
    setEnabled(checked);
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/site-settings/accessibility-enabled", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: checked }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyimpan pengaturan aksesibilitas."));
      }
    } catch (caught) {
      setEnabled(previous);
      setError(
        caught instanceof Error ? caught.message : t("Gagal menyimpan pengaturan aksesibilitas."),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <div>
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">
          {t("Menu aksesibilitas")}
        </p>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t(
            "Matikan untuk menyembunyikan menu aksesibilitas (tombol bulat di pojok kanan bawah) dari seluruh halaman utama. Saat dimatikan, pengaturan yang pernah dipilih pengunjung juga tidak diterapkan.",
          )}
        </p>
      </div>

      {error && <Alert variant="error" title={t("Gagal menyimpan")} message={error} />}

      <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 px-4 py-3 dark:border-gray-800">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {t("Tampilkan menu aksesibilitas di situs")}
        </span>
        <Switch label="" defaultChecked={enabled} disabled={saving} onChange={handleToggle} />
      </div>
    </div>
  );
}
