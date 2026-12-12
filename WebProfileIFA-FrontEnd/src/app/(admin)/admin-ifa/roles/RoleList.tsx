"use client";

import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { PencilIcon, TrashBinIcon } from "@/icons";
import { Eye, GraduationCap, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  type AdminSortOption,
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  useAdminTable,
} from "../_shared/AdminTableTools";
import { RoleDetailPanel } from "./RoleDetailPanel";
import type { RoleDetail, RoleSummary } from "./types";

const SORTS: AdminSortOption<RoleSummary>[] = [
  { value: "name-asc", label: msg("Nama A–Z"), compare: (a, b) => a.name.localeCompare(b.name, "id") },
  { value: "name-desc", label: msg("Nama Z–A"), compare: (a, b) => b.name.localeCompare(a.name, "id") },
  {
    value: "members",
    label: msg("Anggota terbanyak"),
    compare: (a, b) => b.memberCount - a.memberCount,
  },
  {
    value: "status",
    label: msg("Aktif dahulu"),
    compare: (a, b) => Number(b.isActive) - Number(a.isActive),
  },
];

const roleSearchText = (item: RoleSummary) =>
  [item.name, item.description, item.category].filter(Boolean).join(" ");

export function RoleList({
  roles,
  roleDetails,
  selectedRoleId,
  onSelectRole,
  siteUserCount,
}: {
  roles: RoleSummary[];
  roleDetails: Record<string, RoleDetail>;
  selectedRoleId: string | null;
  onSelectRole: (id: string) => void;
  siteUserCount: number;
}) {
  const t = useT();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const table = useAdminTable({
    items: roles,
    searchText: roleSearchText,
    sortOptions: SORTS,
    initialSort: "name-asc",
  });

  const handleDelete = async (item: RoleSummary) => {
    if (!window.confirm(t('Delete "{name}"? This cannot be undone.', { name: item.name }))) return;
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/roles/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to delete");
      }
      router.refresh();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : t("Failed to delete. Please try again."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
        <AdminTableToolbar state={table} sortOptions={SORTS} placeholder={t("Cari role...")} />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="border-b border-gray-100 dark:border-gray-800">
              <TableRow>
                <TableCell isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                  {t("Role")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                  {t("Kategori")}
                </TableCell>
                <TableCell isHeader className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                  {t("Jumlah Anggota")}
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
                  key={item.id}
                  className={item.id === selectedRoleId ? "bg-brand-50/60 dark:bg-brand-500/10" : ""}
                >
                  <TableCell className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      {item.isSystem && (
                        <ShieldCheck className="h-4 w-4 shrink-0 text-brand-500" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                          {item.name}
                        </p>
                        {item.description && (
                          <p className="truncate text-xs text-gray-400">{item.description}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    {item.category ? (
                      <Badge size="sm" color="light">
                        {t(item.category)}
                      </Badge>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    <div className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-300">
                      <Users className="h-4 w-4 text-gray-400" />
                      {item.memberCount}
                    </div>
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    <Badge size="sm" color={item.isActive ? "success" : "light"}>
                      {item.isActive ? t("Aktif") : t("Nonaktif")}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-5 py-4">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectRole(item.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-brand-600 dark:text-gray-400 dark:hover:bg-white/5"
                        title={t("Lihat detail")}
                      >
                        <Eye className="size-4" strokeWidth={1.75} />
                      </button>
                      <Link
                        href={`/admin-ifa/roles/${encodeURIComponent(item.id)}/edit`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
                        title={t("Edit")}
                      >
                        <PencilIcon className="size-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        disabled={busyId === item.id || item.isSystem || item.memberCount > 0}
                        title={
                          item.isSystem
                            ? t("Role sistem tidak dapat dihapus")
                            : item.memberCount > 0
                              ? t("Pindahkan anggota sebelum menghapus role ini")
                              : t("Delete")
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:cursor-not-allowed disabled:opacity-30 dark:text-gray-400 dark:hover:bg-error-500/10"
                      >
                        <TrashBinIcon className="size-4" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            {/* Not a Role — mahasiswa log in through an entirely separate,
                Google-OAuth flow (SiteUser) with no relation to AdminUser or
                this Role table, so they can never actually be assigned one.
                Shown here, visually set apart, only so the real population
                is visible next to the admin roles above it. */}
            <TableBody className="border-t border-dashed border-gray-200 dark:border-gray-700">
              <TableRow>
                <TableCell className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 shrink-0 text-gray-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-500 dark:text-gray-400">
                        {t("Mahasiswa")}
                      </p>
                      <p className="truncate text-xs text-gray-400">
                        {t("Bukan role admin — login publik lewat Google, dikelola terpisah.")}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <Badge size="sm" color="light">
                    {t("Pengguna Situs")}
                  </Badge>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <div className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
                    <Users className="h-4 w-4 text-gray-400" />
                    {siteUserCount}
                  </div>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <Badge size="sm" color="info">
                    {t("Akses publik")}
                  </Badge>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <div className="flex items-center justify-end gap-1">
                    <Link
                      href="/admin-ifa/site-users"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-brand-600 dark:hover:bg-white/5"
                      title={t("Kelola di Pengguna & Akses")}
                    >
                      <Eye className="size-4" strokeWidth={1.75} />
                    </Link>
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        <AdminTablePagination state={table} />
      </div>

      <RoleDetailPanel role={selectedRoleId ? roleDetails[selectedRoleId] : undefined} />
    </div>
  );
}
