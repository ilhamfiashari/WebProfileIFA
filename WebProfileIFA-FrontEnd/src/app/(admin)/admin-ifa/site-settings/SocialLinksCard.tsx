"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useLocale, useT } from "@/i18n/client";
import type { AdminSocialLink, AdminSocialPlatform } from "@/lib/adminApi";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

const PLATFORM_META: Record<
  AdminSocialPlatform,
  { label: string; placeholderUrl: string; placeholderUser: string }
> = {
  github: {
    label: "GitHub",
    placeholderUrl: "https://github.com/username",
    placeholderUser: "@username",
  },
  threads: {
    label: "Threads",
    placeholderUrl: "https://www.threads.net/@username",
    placeholderUser: "@username",
  },
  linkedin: {
    label: "LinkedIn",
    placeholderUrl: "https://www.linkedin.com/in/username/",
    placeholderUser: "Nama Lengkap",
  },
  instagram: {
    label: "Instagram",
    placeholderUrl: "https://www.instagram.com/username",
    placeholderUser: "@username",
  },
  email: {
    label: "Email",
    placeholderUrl: "mailto:nama@domain.ac.id",
    placeholderUser: "nama@domain.ac.id",
  },
  x: {
    label: "X (Twitter)",
    placeholderUrl: "https://x.com/username",
    placeholderUser: "@username",
  },
  youtube: {
    label: "YouTube",
    placeholderUrl: "https://www.youtube.com/@channel",
    placeholderUser: "@channel",
  },
  scholar: {
    label: "Google Scholar",
    placeholderUrl: "https://scholar.google.com/citations?user=...",
    placeholderUser: "Google Scholar",
  },
  sinta: {
    label: "SINTA",
    placeholderUrl: "https://sinta.kemdiktisaintek.go.id/authors/profile/...",
    placeholderUser: "SINTA ID",
  },
  orcid: {
    label: "ORCID",
    placeholderUrl: "https://orcid.org/0000-0000-0000-0000",
    placeholderUser: "0000-0000-0000-0000",
  },
  tiktok: {
    label: "TikTok",
    placeholderUrl: "https://www.tiktok.com/@username",
    placeholderUser: "@username",
  },
  website: {
    label: "Website",
    placeholderUrl: "https://contoh.id",
    placeholderUser: "contoh.id",
  },
};

const PLATFORM_OPTIONS = Object.keys(PLATFORM_META) as AdminSocialPlatform[];

export function SocialLinksCard({ initial }: { initial: AdminSocialLink[] }) {
  const t = useT();
  const en = useLocale() === "en";
  const [links, setLinks] = useState<AdminSocialLink[]>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const updateRow = (index: number, patch: Partial<AdminSocialLink>) => {
    setLinks((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        const next = { ...item, ...patch };
        if (patch.platform && item.label === PLATFORM_META[item.platform].label) {
          next.label = PLATFORM_META[patch.platform].label;
        }
        return next;
      }),
    );
  };

  const addRow = () => {
    const used = new Set(links.map((l) => l.platform));
    const nextPlatform = PLATFORM_OPTIONS.find((p) => !used.has(p)) ?? "website";
    setLinks((prev) => [
      ...prev,
      {
        platform: nextPlatform,
        label: PLATFORM_META[nextPlatform].label,
        username: "",
        url: "",
        enabled: true,
      },
    ]);
  };

  const removeRow = (index: number) => {
    setLinks((prev) => prev.filter((_, i) => i !== index));
  };

  const moveRow = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= links.length) return;
    setLinks((prev) => {
      const next = prev.slice();
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const payload = links
        .map((item) => ({
          platform: item.platform,
          label: item.label.trim() || PLATFORM_META[item.platform].label,
          username: item.username.trim() || item.label.trim() || PLATFORM_META[item.platform].label,
          url: item.url.trim(),
          enabled: item.enabled,
        }))
        .filter((item) => item.url.length > 0);

      const res = await fetch("/api/admin/site-settings/social-links", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ links: payload }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyimpan pengaturan."));
      }
      const result = (await res.json().catch(() => null)) as { links?: AdminSocialLink[] } | null;
      if (Array.isArray(result?.links)) {
        setLinks(result.links);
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">
            {en ? "Social Media & Profile Links" : "Media Sosial & Tautan Profil"}
          </p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {en
              ? "Manage GitHub, Threads, LinkedIn, Instagram, Google Scholar, and other social links shown in the site footer and profile metadata."
              : "Kelola tautan GitHub, Threads, LinkedIn, Instagram, Google Scholar, dan media sosial lainnya yang ditampilkan di footer situs dan metadata profil."}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {saved && <span className="text-xs font-medium text-success-500">{t("Tersimpan ✓")}</span>}
          <Button size="sm" variant="outline" onClick={addRow} disabled={links.length >= 20}>
            <Plus className="mr-1.5 h-4 w-4" />
            {en ? "Add Link" : "Tambah Tautan"}
          </Button>
        </div>
      </div>

      {error && <Alert variant="error" title={t("Gagal menyimpan")} message={error} />}

      {links.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-200 p-4 text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
          {en
            ? "No social links yet. Click Add Link to add GitHub, Threads, or another profile."
            : "Belum ada tautan media sosial. Klik Tambah Tautan untuk menambahkan GitHub, Threads, atau profil lainnya."}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {links.map((item, idx) => {
            const meta = PLATFORM_META[item.platform];
            return (
              <div
                key={`${item.platform}-${idx}`}
                className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-900/40"
              >
                <div className="grid gap-3 md:grid-cols-12">
                  <div className="md:col-span-3">
                    <Label htmlFor={`social-platform-${idx}`}>
                      {en ? "Platform" : "Platform"}
                    </Label>
                    <select
                      id={`social-platform-${idx}`}
                      value={item.platform}
                      onChange={(e) =>
                        updateRow(idx, { platform: e.target.value as AdminSocialPlatform })
                      }
                      className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                    >
                      {PLATFORM_OPTIONS.map((key) => (
                        <option key={key} value={key}>
                          {PLATFORM_META[key].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <Label htmlFor={`social-label-${idx}`}>{en ? "Label" : "Label"}</Label>
                    <Input
                      id={`social-label-${idx}`}
                      value={item.label}
                      onChange={(e) => updateRow(idx, { label: e.target.value })}
                      placeholder={meta.label}
                    />
                  </div>

                  <div className="md:col-span-3">
                    <Label htmlFor={`social-user-${idx}`}>
                      {en ? "Username / Tooltip" : "Username / Tooltip"}
                    </Label>
                    <Input
                      id={`social-user-${idx}`}
                      value={item.username}
                      onChange={(e) => updateRow(idx, { username: e.target.value })}
                      placeholder={meta.placeholderUser}
                    />
                  </div>

                  <div className="md:col-span-4">
                    <Label htmlFor={`social-url-${idx}`}>URL</Label>
                    <Input
                      id={`social-url-${idx}`}
                      value={item.url}
                      onChange={(e) => updateRow(idx, { url: e.target.value })}
                      placeholder={meta.placeholderUrl}
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-200/80 pt-3 dark:border-gray-800">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-700 dark:text-gray-300">
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(e) => updateRow(idx, { enabled: e.target.checked })}
                      className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                    />
                    {en ? "Show on public site" : "Tampilkan di situs publik"}
                  </label>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveRow(idx, -1)}
                      disabled={idx === 0}
                      aria-label={en ? "Move up" : "Geser ke atas"}
                      className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-white disabled:opacity-40 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveRow(idx, 1)}
                      disabled={idx === links.length - 1}
                      aria-label={en ? "Move down" : "Geser ke bawah"}
                      className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-white disabled:opacity-40 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      aria-label={en ? "Remove link" : "Hapus tautan"}
                      className="rounded-lg border border-error-200 p-1.5 text-error-600 hover:bg-error-50 dark:border-error-900/60 dark:text-error-400 dark:hover:bg-error-950/50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div>
        <Button size="sm" loading={saving} onClick={save}>
          {en ? "Save Social Links" : "Simpan Media Sosial"}
        </Button>
      </div>
    </div>
  );
}
