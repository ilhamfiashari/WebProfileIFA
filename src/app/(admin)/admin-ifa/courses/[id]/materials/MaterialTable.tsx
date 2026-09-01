"use client";

import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { PencilIcon, TrashBinIcon } from "@/icons";
import type { AdminCourseMaterial } from "@/lib/adminApi";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  type AdminSortOption,
  useAdminTable,
} from "../../../_shared/AdminTableTools";

const SORTS: AdminSortOption<AdminCourseMaterial>[] = [
  {
    value: "meeting-asc",
    label: "Pertemuan awal",
    compare: (a, b) => a.meetingNumber - b.meetingNumber,
  },
  {
    value: "meeting-desc",
    label: "Pertemuan akhir",
    compare: (a, b) => b.meetingNumber - a.meetingNumber,
  },
  {
    value: "title-asc",
    label: "Judul A–Z",
    compare: (a, b) => a.title.localeCompare(b.title, "id-ID"),
  },
  {
    value: "release",
    label: "Rilis terbaru",
    compare: (a, b) => new Date(b.releaseAt || 0).getTime() - new Date(a.releaseAt || 0).getTime(),
  },
  {
    value: "published",
    label: "Tayang dahulu",
    compare: (a, b) => Number(b.published) - Number(a.published),
  },
];
const materialSearchText = (item: AdminCourseMaterial) =>
  [item.meetingNumber, item.title, item.phase, item.overview].filter(Boolean).join(" ");

export function MaterialTable({
  courseId,
  items,
}: {
  courseId: string;
  items: AdminCourseMaterial[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const table = useAdminTable({
    items,
    searchText: materialSearchText,
    sortOptions: SORTS,
    initialSort: "meeting-asc",
  });

  const remove = async (item: AdminCourseMaterial) => {
    if (!window.confirm(`Hapus materi pertemuan ${item.meetingNumber}: ${item.title}?`)) return;
    setBusyId(item.id);
    try {
      const response = await fetch(`/api/admin/course-materials/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      window.alert("Materi gagal dihapus.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <AdminTableToolbar state={table} sortOptions={SORTS} placeholder="Cari materi..." />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="border-b border-gray-100 dark:border-gray-800">
            <TableRow>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                Pertemuan
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                Materi
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                Rilis
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                Status
              </TableCell>
              <TableCell isHeader className="px-5 py-3">
                <span className="sr-only">Aksi</span>
              </TableCell>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {table.visibleItems.length === 0 && (
              <AdminTableEmptyRow colSpan={5} filtered={Boolean(table.query)} />
            )}
            {table.visibleItems.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="px-5 py-4 text-sm font-semibold text-gray-800 dark:text-white/90">
                  {item.meetingNumber}
                </TableCell>
                <TableCell className="px-5 py-4">
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                    {item.title}
                  </p>
                  {item.phase && <p className="mt-1 text-xs text-gray-500">{item.phase}</p>}
                </TableCell>
                <TableCell className="px-5 py-4 text-xs text-gray-500">
                  {item.releaseAt
                    ? new Date(item.releaseAt).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })
                    : "Langsung"}
                </TableCell>
                <TableCell className="px-5 py-4">
                  <Badge size="sm" color={item.published ? "success" : "warning"}>
                    {item.published ? "Tampil" : "Draft"}
                  </Badge>
                </TableCell>
                <TableCell className="px-5 py-4">
                  <div className="flex items-center justify-end gap-1">
                    <Link
                      href={`/admin-ifa/courses/${encodeURIComponent(courseId)}/materials/${encodeURIComponent(item.id)}/edit`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                      title="Edit materi"
                    >
                      <PencilIcon className="size-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => remove(item)}
                      disabled={busyId === item.id}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-50"
                      title="Hapus materi"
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
