"use client";

import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import { EyeIcon, PencilIcon, TrashBinIcon } from "@/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  type AdminSortOption,
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  useAdminTable,
} from "./AdminTableTools";

type Item = {
  id: string;
  slug: string;
  title: string;
  published: boolean;
  updatedAt: string;
  category?: string | null;
  scheduledAt?: string | null;
};

function statusBadge(item: Item) {
  if (item.published) return { label: msg("Published"), color: "success" as const };
  if (item.scheduledAt && new Date(item.scheduledAt) > new Date()) {
    return { label: msg("Scheduled"), color: "info" as const };
  }
  return { label: msg("Draft"), color: "warning" as const };
}

const SORTS: AdminSortOption<Item>[] = [
  {
    value: "updated-desc",
    label: msg("Terakhir diperbarui"),
    compare: (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  },
  {
    value: "title-asc",
    label: msg("Judul A–Z"),
    compare: (a, b) => a.title.localeCompare(b.title, "id"),
  },
  {
    value: "title-desc",
    label: msg("Judul Z–A"),
    compare: (a, b) => b.title.localeCompare(a.title, "id"),
  },
  {
    value: "published",
    label: msg("Tayang dahulu"),
    compare: (a, b) => Number(b.published) - Number(a.published),
  },
];
const contentSearchText = (item: Item) =>
  [item.title, item.slug, item.category].filter(Boolean).join(" ");

export function ContentTable({ kind, items }: { kind: "posts" | "projects"; items: Item[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const table = useAdminTable({
    items,
    searchText: contentSearchText,
    sortOptions: SORTS,
    initialSort: "updated-desc",
  });

  const handleDelete = async (item: Item) => {
    if (!window.confirm(t('Delete "{title}"? This cannot be undone.', { title: item.title })))
      return;
    setBusySlug(item.slug);
    try {
      const res = await fetch(`/api/admin/${kind}/${encodeURIComponent(item.slug)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert(t("Failed to delete. Please try again."));
    } finally {
      setBusySlug(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <AdminTableToolbar
        state={table}
        sortOptions={SORTS}
        placeholder={t("Cari {v}...", { v: kind === "posts" ? "blog" : "project" })}
      />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="border-b border-gray-100 dark:border-gray-800">
            <TableRow>
              <TableCell
                isHeader
                className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                {t("Title")}
              </TableCell>
              <TableCell
                isHeader
                className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                {t("Status")}
              </TableCell>
              <TableCell
                isHeader
                className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                {t("Updated")}
              </TableCell>
              <TableCell isHeader className="px-5 py-3">
                <span className="sr-only">{t("Actions")}</span>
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
                  {item.title}
                  {kind === "projects" && item.category && (
                    <span className="ml-2 text-xs font-normal text-gray-500 dark:text-gray-400">
                      {t(item.category)}
                    </span>
                  )}
                </TableCell>
                <TableCell className="px-5 py-4">
                  <Badge size="sm" color={statusBadge(item).color}>
                    {statusBadge(item).label}
                  </Badge>
                </TableCell>
                <TableCell className="px-5 py-4 text-sm text-gray-500 dark:text-gray-400">
                  {new Date(item.updatedAt).toLocaleDateString(intlTag(locale), {
                    timeZone: "Asia/Jakarta",
                  })}
                </TableCell>
                <TableCell className="px-5 py-4">
                  <div className="flex items-center justify-end gap-1">
                    {item.published && (
                      <a
                        href={
                          kind === "posts" ? `/blogs/${encodeURIComponent(item.slug)}` : "/projects"
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
                        title={t("View on the site")}
                      >
                        <EyeIcon className="size-4" />
                      </a>
                    )}
                    <Link
                      href={`/admin-ifa/${kind}/${encodeURIComponent(item.slug)}/edit`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
                      title={t("Edit")}
                    >
                      <PencilIcon className="size-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      disabled={busySlug === item.slug}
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
