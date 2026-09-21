"use client";

import Alert from "@/components/ui/alert/Alert";
import Switch from "@/components/form/switch/Switch";
import { useState } from "react";

// Keys must match the backend's MENU_KEYS (site-settings/menu-keys.ts) and
// the public site's routesConfig (app/(public)/_config/routes.ts).
const MENU_ITEMS: { key: string; label: string; group: string }[] = [
  { key: "education", label: "Education", group: "Menu utama" },
  { key: "courses", label: "Course", group: "Menu utama" },
  { key: "calendar", label: "Calendar", group: "Menu utama" },
  { key: "supervision", label: "Supervision Monitoring", group: "Menu utama" },
  { key: "perwalian", label: "Perwalian", group: "Menu utama" },
  { key: "skills", label: "Interest", group: "Menu utama" },
  { key: "projects", label: "Projects", group: "Menu utama" },
  { key: "blogs", label: "Blogs", group: "Menu utama" },
  { key: "contact", label: "Contact", group: "Menu utama" },
  { key: "experience", label: "Experience", group: 'Menu "More"' },
  { key: "certifications", label: "Certifications", group: 'Menu "More"' },
];

export function MenuVisibilityCard({ initial }: { initial: Record<string, boolean> }) {
  const [visibility, setVisibility] = useState<Record<string, boolean>>(initial);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState("");

  const handleToggle = async (key: string, visible: boolean) => {
    setSavingKey(key);
    setError("");
    const previous = visibility[key];
    setVisibility((current) => ({ ...current, [key]: visible }));
    try {
      const response = await fetch("/api/admin/site-settings/menu-visibility", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, visible }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || "Gagal menyimpan pengaturan menu.");
      }
    } catch (caught) {
      setVisibility((current) => ({ ...current, [key]: previous }));
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan pengaturan menu.");
    } finally {
      setSavingKey(null);
    }
  };

  const groups = Array.from(new Set(MENU_ITEMS.map((item) => item.group)));

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <div>
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">Menu Publik</p>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Atur menu apa saja yang ditampilkan di navigasi situs publik. Menu yang dimatikan juga
          langsung tidak bisa diakses lewat URL-nya (menampilkan halaman tidak ditemukan).
        </p>
      </div>

      {error && <Alert variant="error" title="Gagal menyimpan" message={error} />}

      <div className="flex flex-col gap-6">
        {groups.map((group) => (
          <div key={group} className="flex flex-col gap-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">{group}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {MENU_ITEMS.filter((item) => item.group === group).map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 px-4 py-3 dark:border-gray-800"
                >
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {item.label}
                  </span>
                  <Switch
                    label=""
                    defaultChecked={visibility[item.key] !== false}
                    disabled={savingKey === item.key}
                    onChange={(checked) => handleToggle(item.key, checked)}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
