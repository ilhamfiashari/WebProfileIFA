"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import Badge from "@/components/ui/badge/Badge";
import { PencilIcon, TrashBinIcon } from "@/icons";
import type { AdminSkill } from "@/lib/adminApi";
import {
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  type AdminSortOption,
  useAdminTable,
} from "../_shared/AdminTableTools";

const SORTS: AdminSortOption<AdminSkill>[] = [
  { value: "order", label: "Urutan tampilan", compare: (a, b) => a.order - b.order },
  {
    value: "name-asc",
    label: "Nama A–Z",
    compare: (a, b) => a.name.localeCompare(b.name, "id-ID"),
  },
  {
    value: "name-desc",
    label: "Nama Z–A",
    compare: (a, b) => b.name.localeCompare(a.name, "id-ID"),
  },
  { value: "rating", label: "Rating tertinggi", compare: (a, b) => b.rating - a.rating },
  {
    value: "published",
    label: "Tayang dahulu",
    compare: (a, b) => Number(b.published) - Number(a.published),
  },
];
const skillSearchText = (item: AdminSkill) =>
  [item.name, item.description, item.details, item.icon].join(" ");

export function SkillTable({ items }: { items: AdminSkill[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const table = useAdminTable({
    items,
    searchText: skillSearchText,
    sortOptions: SORTS,
    initialSort: "order",
  });

  const handleDelete = async (item: AdminSkill) => {
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/skills/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert("Failed to delete. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <AdminTableToolbar state={table} sortOptions={SORTS} placeholder="Cari interest..." />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="border-b border-gray-100 dark:border-gray-800">
            <TableRow>
              <TableCell
                isHeader
                className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                Name
              </TableCell>
              <TableCell
                isHeader
                className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                Rating
              </TableCell>
              <TableCell
                isHeader
                className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                Status
              </TableCell>
              <TableCell isHeader className="px-5 py-3">
                <span className="sr-only">Actions</span>
              </TableCell>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {table.visibleItems.length === 0 && (
              <AdminTableEmptyRow colSpan={4} filtered={Boolean(table.query)} />
            )}
            {table.visibleItems.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="px-5 py-4 text-sm font-medium text-gray-800 dark:text-white/90">
                  {item.name}
                  <span className="ml-2 text-xs font-normal text-gray-500 dark:text-gray-400">
                    {item.icon}
                  </span>
                </TableCell>
                <TableCell className="px-5 py-4 text-sm text-gray-500 dark:text-gray-400">
                  {item.rating} / 5
                </TableCell>
                <TableCell className="px-5 py-4">
                  <Badge size="sm" color={item.published ? "success" : "warning"}>
                    {item.published ? "Published" : "Draft"}
                  </Badge>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <div className="flex items-center justify-end gap-1">
                    <Link
                      href={`/admin-ifa/skills/${encodeURIComponent(item.id)}/edit`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
                      title="Edit"
                    >
                      <PencilIcon className="size-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      disabled={busyId === item.id}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-error-500/10"
                      title="Delete"
                    >
                      <TrashBinIcon className="size-4" />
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
  );
}
