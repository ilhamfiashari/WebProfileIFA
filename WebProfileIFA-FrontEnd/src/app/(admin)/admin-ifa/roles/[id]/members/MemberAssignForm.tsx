"use client";

import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AdminUserSummary, RoleDetail } from "../../types";

export function MemberAssignForm({
  role,
  adminUsers,
}: {
  role: RoleDetail;
  adminUsers: AdminUserSummary[];
}) {
  const t = useT();
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(role.users.map((u) => u.id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const toggle = (userId: string) => {
    setSelected((prev) => (prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]));
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/roles/${encodeURIComponent(role.id)}/members`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminUserIds: selected }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to save");
      }
      router.push("/admin-ifa/roles");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      {role.isSystem && (
        <div className="flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          {t("Setidaknya satu akun admin harus tetap memakai role sistem ini.")}
        </div>
      )}

      {adminUsers.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-400">{t("Belum ada akun admin.")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
          {adminUsers.map((user) => (
            <li key={user.id} className="flex items-center justify-between gap-3 py-3">
              <label className="flex min-w-0 items-center gap-3">
                <input
                  type="checkbox"
                  checked={selected.includes(user.id)}
                  onChange={() => toggle(user.id)}
                  className="size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                    {user.username}
                  </p>
                  {user.role && user.role.id !== role.id && (
                    <p className="truncate text-xs text-gray-400">
                      {t("Saat ini: {role}", { role: user.role.name })}
                    </p>
                  )}
                </div>
              </label>
            </li>
          ))}
        </ul>
      )}

      {error && <Alert variant="error" title={t("Something went wrong")} message={error} />}

      <div className="flex gap-3">
        <Button size="sm" loading={saving} onClick={handleSave}>
          {t("Simpan Perubahan")}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => router.push("/admin-ifa/roles")}>
          {t("Cancel")}
        </Button>
      </div>
    </div>
  );
}
