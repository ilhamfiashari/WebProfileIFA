"use client";

import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { MODULE_CATEGORIES, ROLE_MODULES } from "@/lib/roleModules";
import { Check, Info, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useMemo, useState } from "react";
import { activityDetail, activityTitle } from "../activity-logs/describe";
import type { ActivityItem } from "../activity-logs/labels";
import type { RoleDetail, RoleSummary } from "./types";

type Pending = Record<string, Record<string, boolean>>;

export function ModulePermissionMatrix({
  roles,
  roleDetails,
  roleActivity,
}: {
  roles: RoleSummary[];
  roleDetails: Record<string, RoleDetail>;
  roleActivity: ActivityItem[];
}) {
  const t = useT();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [pending, setPending] = useState<Pending>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const effective = (roleId: string, moduleKey: string, isSystem: boolean): boolean => {
    if (isSystem) return true;
    if (pending[roleId]?.[moduleKey] !== undefined) return pending[roleId][moduleKey];
    return roleDetails[roleId]?.modulePermissions.some(
      (p) => p.moduleKey === moduleKey && p.canView,
    ) ?? false;
  };

  const toggle = (roleId: string, moduleKey: string, isSystem: boolean) => {
    if (isSystem) return;
    const current = effective(roleId, moduleKey, isSystem);
    setPending((prev) => ({
      ...prev,
      [roleId]: { ...prev[roleId], [moduleKey]: !current },
    }));
  };

  const filteredModules = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase("id");
    return ROLE_MODULES.filter((m) => {
      if (categoryFilter !== "all" && m.category !== categoryFilter) return false;
      if (!normalized) return true;
      return `${t(m.label)} ${t(m.description)}`.toLocaleLowerCase("id").includes(normalized);
    });
  }, [search, categoryFilter, t]);

  const modulesByCategory = useMemo(() => {
    const groups = new Map<string, typeof filteredModules>();
    for (const category of MODULE_CATEGORIES) {
      const items = filteredModules.filter((m) => m.category === category);
      if (items.length) groups.set(category, items);
    }
    return groups;
  }, [filteredModules]);

  const hasPendingChanges = Object.values(pending).some((roleChanges) =>
    Object.keys(roleChanges).length > 0,
  );

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const changedRoleIds = Object.keys(pending).filter(
        (id) => Object.keys(pending[id]).length > 0,
      );
      await Promise.all(
        changedRoleIds.map(async (roleId) => {
          const permissions = ROLE_MODULES.filter((m) => effective(roleId, m.key, false)).map(
            (m) => ({ moduleKey: m.key, canView: true, canEdit: true }),
          );
          const res = await fetch(`/api/admin/roles/${encodeURIComponent(roleId)}/module-permissions`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ permissions }),
          });
          if (!res.ok) {
            const data = await res.json().catch(() => null);
            throw new Error(data?.message || "Failed to save");
          }
        }),
      );
      setPending({});
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Cari modul...")}
            className="h-10 min-w-48 flex-1 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
          >
            <option value="all">{t("Semua Kategori")}</option>
            {MODULE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(c)}
              </option>
            ))}
          </select>
          {(search || categoryFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategoryFilter("all");
              }}
              className="text-sm font-medium text-brand-500 hover:underline"
            >
              {t("Reset Filter")}
            </button>
          )}
        </div>

        <p className="text-xs text-gray-400 sm:hidden">{t("Geser ke samping untuk melihat kolom lainnya →")}</p>

        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left text-xs font-medium text-gray-500 dark:border-gray-800 dark:text-gray-400">
                  <th className="px-5 py-3">{t("Modul")}</th>
                  <th className="px-3 py-3">{t("Kategori")}</th>
                  {roles.map((role) => (
                    <th key={role.id} className="px-3 py-3 text-center">
                      <div className="flex flex-col items-center gap-1">
                        {role.isSystem && <ShieldCheck className="h-3.5 w-3.5 text-brand-500" />}
                        <span className="whitespace-nowrap">{role.name}</span>
                      </div>
                    </th>
                  ))}
                  <th className="px-5 py-3">{t("Deskripsi")}</th>
                </tr>
              </thead>
              <tbody>
                {[...modulesByCategory.entries()].map(([category, items]) => (
                  <Fragment key={category}>
                    <tr className="bg-gray-50 dark:bg-white/5">
                      <td
                        colSpan={3 + roles.length}
                        className="px-5 py-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
                      >
                        {t(category)}
                      </td>
                    </tr>
                    {items.map((module) => (
                      <tr
                        key={module.key}
                        className="border-b border-gray-50 last:border-0 dark:border-gray-800/60"
                      >
                        <td className="px-5 py-3 font-medium text-gray-800 dark:text-white/90">
                          {t(module.label)}
                        </td>
                        <td className="px-3 py-3">
                          <Badge size="sm" color="light">
                            {t(module.category)}
                          </Badge>
                        </td>
                        {roles.map((role) => {
                          const checked = effective(role.id, module.key, role.isSystem);
                          return (
                            <td key={role.id} className="px-3 py-3 text-center">
                              <button
                                type="button"
                                disabled={role.isSystem}
                                onClick={() => toggle(role.id, module.key, role.isSystem)}
                                className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                                  checked
                                    ? "bg-success-100 text-success-600 dark:bg-success-500/20 dark:text-success-400"
                                    : "bg-gray-100 text-gray-400 dark:bg-white/5 dark:text-gray-500"
                                } ${role.isSystem ? "cursor-not-allowed opacity-70" : "cursor-pointer hover:opacity-80"}`}
                                title={
                                  role.isSystem
                                    ? t("Role sistem selalu memiliki akses")
                                    : checked
                                      ? t("Klik untuk mencabut akses")
                                      : t("Klik untuk memberi akses")
                                }
                              >
                                {checked ? (
                                  <Check className="h-4 w-4" strokeWidth={2.5} />
                                ) : (
                                  <X className="h-4 w-4" strokeWidth={2.5} />
                                )}
                              </button>
                            </td>
                          );
                        })}
                        <td className="px-5 py-3 max-w-xs text-xs text-gray-500 dark:text-gray-400">
                          {t(module.description)}
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
                {filteredModules.length === 0 && (
                  <tr>
                    <td
                      colSpan={3 + roles.length}
                      className="px-5 py-10 text-center text-sm text-gray-400"
                    >
                      {t("Data tidak ditemukan.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {error && <p className="text-sm text-error-500">{error}</p>}

        {hasPendingChanges && (
          <div className="flex items-center justify-between rounded-2xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-500/30 dark:bg-brand-500/10">
            <p className="text-sm text-brand-700 dark:text-brand-300">
              {t("Ada perubahan hak akses yang belum disimpan.")}
            </p>
            <div className="flex gap-2">
              <Button size="sm" loading={saving} onClick={handleSave}>
                {t("Simpan Perubahan")}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setPending({})}>
                {t("Batalkan")}
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
            <Info className="h-4 w-4 text-brand-500" />
            {t("Informasi")}
          </div>
          <p className="mt-2 rounded-lg bg-brand-50 p-3 text-xs text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
            {t("Perubahan hak akses akan langsung berlaku setelah disimpan.")}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
          <p className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
            {t("Ringkasan Role")}
          </p>
          <ul className="flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
            {roles.map((role) => {
              const count = role.isSystem
                ? ROLE_MODULES.length
                : ROLE_MODULES.filter((m) => effective(role.id, m.key, false)).length;
              return (
                <li key={role.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    {role.isSystem && <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand-500" />}
                    <span className="truncate text-sm text-gray-700 dark:text-gray-300">{role.name}</span>
                  </div>
                  <Badge size="sm" color="light">
                    {t("{count} modul", { count })}
                  </Badge>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Log Aktivitas Terakhir")}
            </p>
            <Link
              href="/admin-ifa/activity-logs"
              className="text-xs font-medium text-brand-500 hover:underline"
            >
              {t("Lihat Semua →")}
            </Link>
          </div>
          {roleActivity.length === 0 ? (
            <p className="text-xs text-gray-400">{t("Belum ada aktivitas.")}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {roleActivity.map((item) => (
                <li key={item.id} className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-white/5">
                    <ShieldCheck className="h-3.5 w-3.5 text-gray-500 dark:text-gray-400" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-gray-800 dark:text-white/90">
                      {item.actor} {activityTitle(item, t).toLocaleLowerCase("id")}
                    </p>
                    <p className="truncate text-xs text-gray-400">{activityDetail(item, t)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
