"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import type { AdminCookieConsentSettings } from "@/lib/adminApi";
import { Cookie } from "lucide-react";
import { useState } from "react";
import { SettingRow, SettingSwitch } from "../settings/SettingSwitch";

export function CookieConsentSettingsCard({
  initial,
}: {
  initial: AdminCookieConsentSettings;
}) {
  const t = useT();
  const [settings, setSettings] = useState<AdminCookieConsentSettings>(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const persist = async (next: AdminCookieConsentSettings) => {
    const previous = settings;
    setSettings(next);
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/admin/site-settings/cookie-consent", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyimpan pengaturan cookie consent."));
      }
      const data = (await response.json()) as AdminCookieConsentSettings;
      setSettings(data);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (caught) {
      setSettings(previous);
      setError(
        caught instanceof Error
          ? caught.message
          : t("Gagal menyimpan pengaturan cookie consent."),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
            <Cookie className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Popup Persetujuan Cookie & Privasi")}
            </p>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t(
                "Tampilkan popup persetujuan cookie yang selaras dengan tema situs publik untuk kontrol analitik pengunjung dan preferensi privasi.",
              )}
            </p>
          </div>
        </div>
        {saved && (
          <span className="shrink-0 text-xs font-medium text-success-600 dark:text-success-400">
            {t("Tersimpan ✓")}
          </span>
        )}
      </div>

      {error && <Alert variant="error" title={t("Gagal menyimpan")} message={error} />}

      <div className="divide-y divide-gray-100 dark:divide-gray-800">
        <SettingRow
          id="cookie-consent-enabled"
          title={t("Tampilkan popup cookie di situs publik")}
          description={t(
            "Menampilkan kartu persetujuan cookie di pojok kiri bawah bagi pengunjung yang belum memilih preferensi.",
          )}
        >
          <SettingSwitch
            labelledBy="cookie-consent-enabled"
            checked={settings.enabled}
            disabled={saving}
            onChange={(checked) => void persist({ ...settings, enabled: checked })}
          />
        </SettingRow>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="cookie-privacy-url">{t("Tautan Kebijakan Privasi")}</Label>
          <Input
            id="cookie-privacy-url"
            value={settings.privacyUrl}
            onChange={(e) => setSettings((s) => ({ ...s, privacyUrl: e.target.value }))}
            placeholder="/privacy"
          />
        </div>
        <div>
          <Label htmlFor="cookie-impressum-url">{t("Tautan Impressum")}</Label>
          <Input
            id="cookie-impressum-url"
            value={settings.impressumUrl}
            onChange={(e) => setSettings((s) => ({ ...s, impressumUrl: e.target.value }))}
            placeholder="/impressum"
          />
        </div>
      </div>

      <div>
        <Button size="sm" loading={saving} onClick={() => void persist(settings)}>
          {t("Simpan Tautan Privasi")}
        </Button>
      </div>
    </div>
  );
}
