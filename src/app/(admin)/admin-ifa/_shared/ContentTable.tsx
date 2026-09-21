"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import Badge from "@/components/ui/badge/Badge";
import { EyeIcon, PencilIcon, TrashBinIcon } from "@/icons";
import {
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  type AdminSortOption,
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
  if (item.published) return { label: "Published", color: "success" as const };
  if (item.scheduledAt && new Date(item.scheduledAt) > new Date()) {
    return { label: "Scheduled", color: "info" as const };
  }
  return { label: "Draft", color: "warning" as const };
}

const SORTS: AdminSortOption<Item>[] = [
  {
    value: "updated-desc",
    label: "Terakhir diperbarui",
    compare: (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  },
  {
    value: "title-asc",
    label: "Judul A–Z",
    compare: (a, b) => a.title.localeCompare(b.title, "id-ID"),
  },
  {
    value: "title-desc",
    label: "Judul Z–A",
    compare: (a, b) => b.title.localeCompare(a.title, "id-ID"),
  },
  {
    value: "published",
    label: "Tayang dahulu",
    compare: (a, b) => Number(b.published) - Number(a.published),
  },
];
const contentSearchText = (item: Item) =>
  [item.title, item.slug, item.category].filter(Boolean).join(" ");

export function ContentTable({ kind, items }: { kind: "posts" | "projects"; items: Item[] }) {
  const router = useRouter();
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const table = useAdminTable({
    items,
    searchText: contentSearchText,
    sortOptions: SORTS,
    initialSort: "updated-desc",
  });

  const handleDelete = async (item: Item) => {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    setBusySlug(item.slug);
    try {
      const res = await fetch(`/api/admin/${kind}/${encodeURIComponent(item.slug)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert("Failed to delete. Please try again.");
    } finally {
      setBusySlug(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <AdminTableToolbar
        state={table}
        sortOptions={SORTS}
        placeholder={`Cari ${kind === "posts" ? "blog" : "project"}...`}
      />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="border-b border-gray-100 dark:border-gray-800">
            <TableRow>
              <TableCell
                isHeader
                className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                Title
              </TableCell>
              <TableCell
                isHeader
                className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                Status
              </TableCell>
              <TableCell
                isHeader
                className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400"
              >
                Updated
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
                  {item.title}
                  {kind === "projects" && item.category && (
                    <span className="ml-2 text-xs font-normal text-gray-500 dark:text-gray-400">
                      {item.category}
                    </span>
                  )}
                </TableCell>
                <TableCell className="px-5 py-4">
                  <Badge size="sm" color={statusBadge(item).color}>
                    {statusBadge(item).label}
                  </Badge>
                </TableCell>
                <TableCell className="px-5 py-4 text-sm text-gray-500 dark:text-gray-400">
                  {new Date(item.updatedAt).toLocaleDateString()}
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
                        title="View on the site"
                      >
                        <EyeIcon className="size-4" />
                      </a>
                    )}
                    <Link
                      href={`/admin-ifa/${kind}/${encodeURIComponent(item.slug)}/edit`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
                      title="Edit"
                    >
                      <PencilIcon className="size-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      disabled={busySlug === item.slug}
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
