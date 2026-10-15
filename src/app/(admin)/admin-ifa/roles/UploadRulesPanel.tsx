"use client";

import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { PencilIcon } from "@/icons";
import { ROLE_MODULES, ROLE_UPLOAD_EXTENSIONS } from "@/lib/roleModules";
import { CheckCircle2, Eye, Link2, ShieldCheck, UploadCloud, Users as UsersIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  type AdminSortOption,
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  useAdminTable,
} from "../_shared/AdminTableTools";
import type { RoleSummary, UploadRule } from "./types";

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  tone: "brand" | "success" | "indigo" | "warning";
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-500 dark:bg-brand-500/15 dark:text-brand-400",
    success: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-400",
    indigo: "bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400",
    warning: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
  } as const;
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className="text-xl font-bold text-gray-800 dark:text-white/90">{value}</p>
        <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</p>
      </div>
    </div>
  );
}

function formatSize(kb: number) {
  return kb >= 1024 ? `${(kb / 1024).toFixed(kb % 1024 === 0 ? 0 : 1)} MB` : `${kb} KB`;
}

const SORTS: AdminSortOption<UploadRule>[] = [
  { value: "name-asc", label: msg("Nama A–Z"), compare: (a, b) => a.name.localeCompare(b.name, "id") },
  {
    value: "status",
    label: msg("Aktif dahulu"),
    compare: (a, b) => Number(b.isActive) - Number(a.isActive),
  },
];

const ruleSearchText = (item: UploadRule) => [item.name, item.description, item.path].join(" ");

export function UploadRulesPanel({ rules, roles }: { rules: UploadRule[]; roles: RoleSummary[] }) {
  const t = useT();
  const router = useRouter();
  const [moduleFilter, setModuleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedKey, setSelectedKey] = useState<string | null>(rules[0]?.endpointKey ?? null);
  const [editing, setEditing] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  const handleToggleActive = async (item: UploadRule) => {
    setTogglingKey(item.endpointKey);
    try {
      const res = await fetch(`/api/admin/upload-rules/${encodeURIComponent(item.endpointKey)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          allowedExtensions: item.allowedExtensions,
          maxSizeKb: item.maxSizeKb,
          maxFiles: item.maxFiles,
          isActive: !item.isActive,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to save");
      }
      router.refresh();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : t("Failed to save"));
    } finally {
      setTogglingKey(null);
    }
  };

  const filteredByDropdowns = rules.filter(
    (r) =>
      (moduleFilter === "all" || r.moduleKey === moduleFilter) &&
      (statusFilter === "all" || (statusFilter === "active" ? r.isActive : !r.isActive)),
  );
  const table = useAdminTable({
    items: filteredByDropdowns,
    searchText: ruleSearchText,
    sortOptions: SORTS,
    initialSort: "name-asc",
  });

  const selected = rules.find((r) => r.endpointKey === selectedKey);
  const uniqueRoleIds = new Set(rules.flatMap((r) => r.roles.map((role) => role.id)));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={UploadCloud} label={t("Total Endpoint Upload")} value={rules.length} tone="brand" />
        <StatCard
          icon={CheckCircle2}
          label={t("Endpoint Aktif")}
          value={rules.filter((r) => r.isActive).length}
          tone="success"
        />
        <StatCard icon={UsersIcon} label={t("Role Terkait")} value={uniqueRoleIds.size} tone="indigo" />
        <StatCard icon={ShieldCheck} label={t("Role Tersedia")} value={roles.length} tone="warning" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
          <AdminTableToolbar
            state={table}
            sortOptions={SORTS}
            placeholder={t("Cari endpoint atau fitur...")}
            extraFilter={
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                >
                  <option value="all">{t("Semua Status")}</option>
                  <option value="active">{t("Aktif")}</option>
                  <option value="inactive">{t("Nonaktif")}</option>
                </select>
                <select
                  value={moduleFilter}
                  onChange={(e) => setModuleFilter(e.target.value)}
                  className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                >
                  <option value="all">{t("Semua Modul")}</option>
                  {ROLE_MODULES.map((m) => (
                    <option key={m.key} value={m.key}>
                      {t(m.label)}
                    </option>
                  ))}
                </select>
              </div>
            }
          />
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-gray-100 dark:border-gray-800">
                <TableRow>
                  <TableCell isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Endpoint / Fitur")}
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Modul")}
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Jumlah Role")}
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                    {t("Status")}
                  </TableCell>
                  <TableCell isHeader className="px-5 py-3">
                    <span className="sr-only">{t("Actions")}</span>
                  </TableCell>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
                {table.visibleItems.length === 0 && (
                  <AdminTableEmptyRow colSpan={5} filtered={Boolean(table.query)} />
                )}
                {table.visibleItems.map((item) => (
                  <TableRow
                    key={item.endpointKey}
                    className={item.endpointKey === selectedKey ? "bg-brand-50/60 dark:bg-brand-500/10" : ""}
                  >
                    <TableCell className="px-5 py-4">
                      <p className="text-sm font-medium text-gray-800 dark:text-white/90">{t(item.name)}</p>
                      <p className="mt-0.5 max-w-xs text-xs text-gray-400">{t(item.description)}</p>
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      <Badge size="sm" color="light">
                        {t(ROLE_MODULES.find((m) => m.key === item.moduleKey)?.label ?? item.moduleKey)}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      <div className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-300">
                        <UsersIcon className="h-4 w-4 text-gray-400" />
                        {item.roles.length}
                      </div>
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        disabled={togglingKey === item.endpointKey}
                        role="switch"
                        aria-checked={item.isActive}
                        title={item.isActive ? t("Nonaktifkan endpoint ini") : t("Aktifkan endpoint ini")}
                        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
                          item.isActive ? "bg-brand-500" : "bg-gray-200 dark:bg-white/10"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-theme-sm transition-transform ${
                            item.isActive ? "translate-x-full" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </TableCell>
                    <TableCell className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedKey(item.endpointKey);
                            setEditing(false);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-brand-600 dark:text-gray-400 dark:hover:bg-white/5"
                          title={t("Lihat detail")}
                        >
                          <Eye className="size-4" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedKey(item.endpointKey);
                            setEditing(true);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
                          title={t("Edit")}
                        >
                          <PencilIcon className="size-4" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <AdminTablePagination state={table} />
        </div>

        {selected ? (
          editing ? (
            <UploadRuleEditForm
              rule={selected}
              roles={roles}
              onDone={() => {
                setEditing(false);
                router.refresh();
              }}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <UploadRuleDetail rule={selected} onEdit={() => setEditing(true)} />
          )
        ) : (
          <div className="flex h-full min-h-64 items-center justify-center rounded-2xl border border-dashed border-gray-200 p-8 text-center text-sm text-gray-400 dark:border-gray-700">
            {t("Pilih endpoint untuk melihat detail.")}
          </div>
        )}
      </div>
    </div>
  );
}

function UploadRuleDetail({ rule, onEdit }: { rule: UploadRule; onEdit: () => void }) {
  const t = useT();
  return (
    <div className="flex h-full flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-bold text-gray-800 dark:text-white/90">{t(rule.name)}</h3>
            <Badge size="sm" color={rule.isActive ? "success" : "error"}>
              {rule.isActive ? t("Aktif") : t("Nonaktif")}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{t(rule.description)}</p>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          <PencilIcon className="h-3.5 w-3.5" />
          {t("Edit Aturan")}
        </button>
      </div>

      <div className="rounded-xl border border-gray-100 p-3 dark:border-gray-800">
        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
          <Link2 className="h-3.5 w-3.5" />
          {t("Path Endpoint")}
        </div>
        <p className="mt-1 font-mono text-xs text-gray-700 dark:text-gray-300">
          {rule.method} {rule.path}
        </p>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
          {t("Role yang Diizinkan")}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {rule.roles.map((role) => (
            <Badge key={role.id} size="sm" color="primary">
              {role.name}
            </Badge>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
          {t("Tipe File Diizinkan")}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {rule.allowedExtensions.map((ext) => (
            <Badge key={ext} size="sm" color="light">
              .{ext}
            </Badge>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-gray-100 p-3 dark:border-gray-800">
          <p className="text-xs text-gray-500 dark:text-gray-400">{t("Ukuran Maksimal")}</p>
          <p className="mt-1 text-sm font-semibold text-gray-800 dark:text-white/90">
            {formatSize(rule.maxSizeKb)}
          </p>
        </div>
        <div className="rounded-xl border border-gray-100 p-3 dark:border-gray-800">
          <p className="text-xs text-gray-500 dark:text-gray-400">{t("Jumlah File Maksimal")}</p>
          <p className="mt-1 text-sm font-semibold text-gray-800 dark:text-white/90">
            {t("{count} file", { count: rule.maxFiles })}
          </p>
        </div>
      </div>

      <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-400 dark:bg-white/5">
        {t(
          "Pengaturan ini belum ditegakkan otomatis oleh endpoint upload — perubahan di sini hanya mengubah kebijakan yang tercatat, bukan validasi sungguhan di kode.",
        )}
      </p>
    </div>
  );
}

function UploadRuleEditForm({
  rule,
  roles,
  onDone,
  onCancel,
}: {
  rule: UploadRule;
  roles: RoleSummary[];
  onDone: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const [extensions, setExtensions] = useState(rule.allowedExtensions);
  const [maxSizeKb, setMaxSizeKb] = useState(String(rule.maxSizeKb));
  const [maxFiles, setMaxFiles] = useState(String(rule.maxFiles));
  const [isActive, setIsActive] = useState(rule.isActive);
  const [roleIds, setRoleIds] = useState(rule.roles.map((r) => r.id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setExtensions(rule.allowedExtensions);
    setMaxSizeKb(String(rule.maxSizeKb));
    setMaxFiles(String(rule.maxFiles));
    setIsActive(rule.isActive);
    setRoleIds(rule.roles.map((r) => r.id));
    setError("");
  }, [rule]);

  const toggleExtension = (ext: string) =>
    setExtensions((prev) => (prev.includes(ext) ? prev.filter((e) => e !== ext) : [...prev, ext]));
  const toggleRole = (roleId: string) =>
    setRoleIds((prev) => (prev.includes(roleId) ? prev.filter((id) => id !== roleId) : [...prev, roleId]));

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const [ruleRes, rolesRes] = await Promise.all([
        fetch(`/api/admin/upload-rules/${encodeURIComponent(rule.endpointKey)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            allowedExtensions: extensions,
            maxSizeKb: Number(maxSizeKb) || 1,
            maxFiles: Number(maxFiles) || 1,
            isActive,
          }),
        }),
        fetch(`/api/admin/upload-rules/${encodeURIComponent(rule.endpointKey)}/roles`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roleIds }),
        }),
      ]);
      if (!ruleRes.ok) {
        const data = await ruleRes.json().catch(() => null);
        throw new Error(data?.message || "Failed to save");
      }
      if (!rolesRes.ok) {
        const data = await rolesRes.json().catch(() => null);
        throw new Error(data?.message || "Failed to save");
      }
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save"));
    } finally {
      setSaving(false);
    }
  };

  const assignableRoles = roles.filter((r) => !r.isSystem);

  return (
    <div className="flex h-full flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
      <div>
        <h3 className="text-sm font-bold text-gray-800 dark:text-white/90">{t(rule.name)}</h3>
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{t(rule.description)}</p>
      </div>

      <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
          className="size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
        />
        {t("Endpoint aktif")}
      </label>

      <div>
        <p className="mb-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
          {t("Tipe File Diizinkan")}
        </p>
        <div className="flex flex-wrap gap-2">
          {ROLE_UPLOAD_EXTENSIONS.map((ext) => {
            const active = extensions.includes(ext);
            return (
              <button
                key={ext}
                type="button"
                onClick={() => toggleExtension(ext)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-brand-500 bg-brand-500 text-white"
                    : "border-gray-300 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
                }`}
              >
                .{ext}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-gray-400">
          {t("Hanya tipe yang memang didukung kode endpoint ini yang akan diterima saat disimpan.")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300" htmlFor="maxSizeKb">
            {t("Ukuran maksimal (KB)")}
          </label>
          <input
            id="maxSizeKb"
            type="number"
            min="1"
            value={maxSizeKb}
            onChange={(e) => setMaxSizeKb(e.target.value)}
            className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300" htmlFor="maxFiles">
            {t("Jumlah file maksimal")}
          </label>
          <input
            id="maxFiles"
            type="number"
            min="1"
            value={maxFiles}
            onChange={(e) => setMaxFiles(e.target.value)}
            className="h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-gray-600 dark:text-gray-300">
          {t("Role yang Diizinkan")}
        </p>
        <div className="flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500 dark:bg-white/5 dark:text-gray-400">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          {t("Super Admin selalu diizinkan dan tidak perlu dipilih.")}
        </div>
        <div className="mt-2 flex flex-col gap-1.5">
          {assignableRoles.length === 0 ? (
            <p className="text-xs text-gray-400">{t("Belum ada role lain selain Super Admin.")}</p>
          ) : (
            assignableRoles.map((role) => (
              <label key={role.id} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={roleIds.includes(role.id)}
                  onChange={() => toggleRole(role.id)}
                  className="size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                />
                {role.name}
              </label>
            ))
          )}
        </div>
      </div>

      {error && <p className="text-xs text-error-500">{error}</p>}

      <div className="flex gap-3">
        <Button size="sm" loading={saving} onClick={handleSave}>
          {t("Simpan Perubahan")}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          {t("Cancel")}
        </Button>
      </div>
    </div>
  );
}
