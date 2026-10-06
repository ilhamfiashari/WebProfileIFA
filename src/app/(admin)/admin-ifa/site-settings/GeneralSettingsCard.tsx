"use client";

import ImageUploadField from "@/components/form/ImageUploadField";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { useState } from "react";

type GeneralSettings = {
  siteTitle: string;
  tagline: string;
  logoUrl: string | null;
};

export function GeneralSettingsCard({ initial }: { initial: GeneralSettings }) {
  const t = useT();
  const [settings, setSettings] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof GeneralSettings>(key: K, value: GeneralSettings[K]) =>
    setSettings((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch("/api/admin/site-settings/general", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyimpan pengaturan."));
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Gagal menyimpan pengaturan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">
            {t("Identitas Situs")}
          </p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t("Judul, tagline, dan logo yang ditampilkan di seluruh situs.")}
          </p>
        </div>
        {saved && <span className="text-xs font-medium text-success-500">{t("Tersimpan ✓")}</span>}
      </div>

      {error && <Alert variant="error" title={t("Gagal menyimpan")} message={error} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="site-title">{t("Judul Situs")}</Label>
          <Input
            id="site-title"
            value={settings.siteTitle}
            onChange={(e) => set("siteTitle", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="site-tagline">{t("Tagline")}</Label>
          <Input
            id="site-tagline"
            value={settings.tagline}
            onChange={(e) => set("tagline", e.target.value)}
            placeholder={t(
              "Contoh: Dosen Informatika di Institut Teknologi Sumatera (ITERA), bergerak di bidang keamanan siber, IoT, dan pengembangan web/mobile.",
            )}
          />
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t(
              "Ditampilkan sebagai deskripsi singkat di bawah nama pada halaman utama. Kosongkan untuk memakai teks bawaan.",
            )}
          </p>
        </div>
      </div>

      <ImageUploadField
        id="site-logo"
        label={t("Logo")}
        value={settings.logoUrl || ""}
        onChange={(url) => set("logoUrl", url || null)}
        hint={t("PNG atau JPG, maksimal 1 MB. Kosongkan untuk memakai logo bawaan.")}
      />

      <div>
        <Button size="sm" loading={saving} onClick={save}>
          {t("Simpan Pengaturan")}
        </Button>
      </div>
    </div>
  );
}
