"use client";

import Alert from "@/components/ui/alert/Alert";
import { useT } from "@/i18n/client";
import type { AdminBlogNewsletterSettings } from "@/lib/adminApi";
import { MailCheck } from "lucide-react";
import { useState } from "react";
import { SettingRow, SettingSwitch } from "../settings/SettingSwitch";

export function BlogNewsletterSettingsCard({
  initial,
}: {
  initial: AdminBlogNewsletterSettings;
}) {
  const t = useT();
  const [settings, setSettings] = useState<AdminBlogNewsletterSettings>(initial);
  const [savingKey, setSavingKey] = useState<keyof AdminBlogNewsletterSettings | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const toggle = async (key: keyof AdminBlogNewsletterSettings, next: boolean) => {
    const previous = settings;
    const updated = { ...settings, [key]: next };
    setSettings(updated);
    setSavingKey(key);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/admin/site-settings/blog-newsletter", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: next }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyimpan pengaturan langganan blog."));
      }
      const savedData = (await response.json()) as AdminBlogNewsletterSettings;
      setSettings(savedData);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (caught) {
      setSettings(previous);
      setError(
        caught instanceof Error
          ? caught.message
          : t("Gagal menyimpan pengaturan langganan blog."),
      );
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
            <MailCheck className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Langganan & Newsletter Blog")}
            </p>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t(
                "Atur apakah pengunjung dapat berlangganan artikel via email, tempat widget tampil, serta pengiriman email konfirmasi dan notifikasi otomatis.",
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
          id="newsletter-enabled"
          title={t("Aktifkan langganan artikel blog")}
          description={t(
            "Jika dimatikan, formulir pendaftaran subscriber disembunyikan dan pendaftaran baru ditolak.",
          )}
        >
          <SettingSwitch
            labelledBy="newsletter-enabled"
            checked={settings.enabled}
            disabled={savingKey !== null}
            onChange={(checked) => toggle("enabled", checked)}
          />
        </SettingRow>

        <SettingRow
          id="newsletter-show-article"
          title={t("Tampilkan kartu langganan di halaman artikel")}
          description={t(
            "Menampilkan kotak berlangganan email di sidebar kanan setiap halaman baca artikel.",
          )}
        >
          <SettingSwitch
            labelledBy="newsletter-show-article"
            checked={settings.showOnArticlePage}
            disabled={savingKey !== null || !settings.enabled}
            onChange={(checked) => toggle("showOnArticlePage", checked)}
          />
        </SettingRow>

        <SettingRow
          id="newsletter-show-list"
          title={t("Tampilkan banner langganan di daftar blog")}
          description={t(
            "Menampilkan ajakan berlangganan artikel di halaman direktori blog (/blogs).",
          )}
        >
          <SettingSwitch
            labelledBy="newsletter-show-list"
            checked={settings.showOnBlogList}
            disabled={savingKey !== null || !settings.enabled}
            onChange={(checked) => toggle("showOnBlogList", checked)}
          />
        </SettingRow>

        <SettingRow
          id="newsletter-welcome"
          title={t("Kirim email selamat datang otomatis")}
          description={t(
            "Mengirim email konfirmasi dwibahasa dengan tautan berhenti berlangganan saat subscriber baru mendaftar.",
          )}
        >
          <SettingSwitch
            labelledBy="newsletter-welcome"
            checked={settings.sendWelcomeEmail}
            disabled={savingKey !== null || !settings.enabled}
            onChange={(checked) => toggle("sendWelcomeEmail", checked)}
          />
        </SettingRow>

        <SettingRow
          id="newsletter-auto-publish"
          title={t("Notifikasi otomatis saat artikel baru terbit")}
          description={t(
            "Otomatis mengirim email pemberitahuan ke seluruh subscriber aktif ketika artikel baru langsung dipublikasikan.",
          )}
        >
          <SettingSwitch
            labelledBy="newsletter-auto-publish"
            checked={settings.autoNotifyOnPublish}
            disabled={savingKey !== null || !settings.enabled}
            onChange={(checked) => toggle("autoNotifyOnPublish", checked)}
          />
        </SettingRow>
      </div>
    </div>
  );
}
