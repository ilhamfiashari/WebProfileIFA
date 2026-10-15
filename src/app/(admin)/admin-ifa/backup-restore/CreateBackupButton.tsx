"use client";

import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { Database } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function CreateBackupButton() {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [options, setOptions] = useState({ includeDatabase: true, includeFiles: true });

  const handleCreate = async () => {
    setCreating(true);
    setError("");
    try {
      const res = await fetch("/api/admin/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(options),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to create backup");
      }
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to create backup"));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="relative">
      <Button size="sm" loading={creating} onClick={() => setOpen((v) => !v)}>
        <Database className="mr-1.5 inline size-4" />
        {t("Backup Manual")}
      </Button>
      {open && (
        <div className="absolute right-0 z-10 mt-2 w-72 rounded-xl border border-gray-200 bg-white p-4 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900">
          <p className="mb-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
            {t("Komponen yang dicadangkan")}
          </p>
          <label className="flex items-center gap-2 py-1 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={options.includeDatabase}
              onChange={(e) => setOptions((prev) => ({ ...prev, includeDatabase: e.target.checked }))}
              className="size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
            />
            {t("Database")}
          </label>
          <label className="flex items-center gap-2 py-1 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={options.includeFiles}
              onChange={(e) => setOptions((prev) => ({ ...prev, includeFiles: e.target.checked }))}
              className="size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
            />
            {t("File upload")}
          </label>
          {error && <p className="mt-1.5 text-xs text-error-500">{error}</p>}
          <Button
            size="sm"
            className="mt-3 w-full"
            loading={creating}
            disabled={!options.includeDatabase && !options.includeFiles}
            onClick={handleCreate}
          >
            {t("Mulai Backup")}
          </Button>
        </div>
      )}
    </div>
  );
}
