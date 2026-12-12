"use client";

import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { PencilIcon, TrashBinIcon, PlusIcon } from "@/icons";
import type { AdminCourse } from "@/lib/adminApi";
import { BookOpen, Eye } from "lucide-react";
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

// Mirrors the public course card: the flagship course has its own page, every
// other one lives under /courses/materials/[id].
function publicCoursePath(course: AdminCourse) {
  return course.name.trim().toLocaleLowerCase("id") === "keamanan dalam perangkat lunak"
    ? "/courses/keamanan-dalam-perangkat-lunak"
    : `/courses/materials/${encodeURIComponent(course.id)}`;
}

const SORTS: AdminSortOption<AdminCourse>[] = [
  { value: "order", label: msg("Urutan tampilan"), compare: (a, b) => a.order - b.order },
  {
    value: "name-asc",
    label: msg("Nama A–Z"),
    compare: (a, b) => a.name.localeCompare(b.name, "id"),
  },
  {
    value: "name-desc",
    label: msg("Nama Z–A"),
    compare: (a, b) => b.name.localeCompare(a.name, "id"),
  },
  {
    value: "materials",
    label: msg("Materi terbanyak"),
    compare: (a, b) => b.materialCount - a.materialCount,
  },
  {
    value: "published",
    label: msg("Tayang dahulu"),
    compare: (a, b) => Number(b.published) - Number(a.published),
  },
];

const courseSearchText = (item: AdminCourse) =>
  [item.name, item.institution, item.description, item.classification].filter(Boolean).join(" ");

export function CourseTable({ items }: { items: AdminCourse[] }) {
  const t = useT();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const table = useAdminTable({
    items,
    searchText: courseSearchText,
    sortOptions: SORTS,
    initialSort: "order",
  });

  const handleDelete = async (item: AdminCourse) => {
    if (!window.confirm(t('Delete "{name}"? This cannot be undone.', { name: item.name }))) return;
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/courses/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert(t("Failed to delete. Please try again."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <AdminTableToolbar
        state={table}
        sortOptions={SORTS}
        placeholder={t("Cari mata kuliah...")}
        actions={
          <Link
            href="/admin-ifa/courses/new"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          >
            <PlusIcon className="size-4" />
            {t("New")}
          </Link>
        }
      />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="border-b border-gray-100 dark:border-gray-800">
            <TableRow>
              <TableCell
                isHeader
                className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                {t("Name")}
              </TableCell>
              <TableCell
                isHeader
                className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                {t("Status")}
              </TableCell>
              <TableCell isHeader className="px-5 py-3">
                <span className="sr-only">{t("Actions")}</span>
              </TableCell>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {table.visibleItems.length === 0 && (
              <AdminTableEmptyRow colSpan={3} filtered={Boolean(table.query)} />
            )}
            {table.visibleItems.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="px-5 py-4 text-sm font-medium text-gray-800 dark:text-white/90">
                  <span className="mr-2">{item.name}</span>
                  <Badge size="sm" color={item.classification === "Wajib" ? "primary" : "light"}>
                    {t("MK {type}", { type: t(item.classification) })}
                  </Badge>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <Badge size="sm" color={item.published ? "success" : "warning"}>
                    {item.published ? t("Published") : t("Draft")}
                  </Badge>
                  <p className="mt-1 text-xs text-gray-500">
                    {t("{count} materi", { count: item.materialCount || 0 })}
                  </p>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <div className="flex items-center justify-end gap-1">
                    {item.published ? (
                      <Link
                        href={publicCoursePath(item)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-brand-600 dark:text-gray-400 dark:hover:bg-white/5"
                        title={t("Lihat di situs")}
                        aria-label={t("Lihat {name} di situs", { name: item.name })}
                      >
                        <Eye className="size-4" strokeWidth={1.75} />
                      </Link>
                    ) : (
                      <span
                        className="flex h-8 w-8 cursor-not-allowed items-center justify-center rounded-lg text-gray-300 dark:text-gray-600"
                        title={t("Belum tampil di situs (Draft)")}
                      >
                        <Eye className="size-4" strokeWidth={1.75} />
                      </span>
                    )}
                    <Link
                      href={`/admin-ifa/courses/${encodeURIComponent(item.id)}/materials`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-brand-600 dark:text-gray-400 dark:hover:bg-white/5"
                      title={t("Kelola materi")}
                    >
                      <BookOpen className="size-4" />
                    </Link>
                    <Link
                      href={`/admin-ifa/courses/${encodeURIComponent(item.id)}/edit`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
                      title={t("Edit")}
                    >
                      <PencilIcon className="size-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      disabled={busyId === item.id}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-50 dark:text-gray-400 dark:hover:bg-error-500/10"
                      title={t("Delete")}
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
