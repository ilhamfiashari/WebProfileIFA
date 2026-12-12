"use client";

import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import { TrashBinIcon } from "@/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  type AdminSortOption,
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  useAdminTable,
} from "../_shared/AdminTableTools";

type Message = {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
};

const SORTS: AdminSortOption<Message>[] = [
  {
    value: "newest",
    label: msg("Pesan terbaru"),
    compare: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  },
  {
    value: "oldest",
    label: msg("Pesan terlama"),
    compare: (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  },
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
];
const messageSearchText = (item: Message) => [item.name, item.email, item.message].join(" ");

export function MessagesList({ messages }: { messages: Message[] }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const table = useAdminTable({
    items: messages,
    searchText: messageSearchText,
    sortOptions: SORTS,
    initialSort: "newest",
  });

  const handleDelete = async (message: Message) => {
    if (!window.confirm(t("Delete message from {name}?", { name: message.name }))) return;
    setBusyId(message.id);
    try {
      const res = await fetch(`/api/admin/messages/${encodeURIComponent(message.id)}`, {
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
      <AdminTableToolbar state={table} sortOptions={SORTS} placeholder={t("Cari pesan...")} />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="border-b border-gray-100 dark:border-gray-800">
            <TableRow>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                {t("Pengirim")}
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                {t("Pesan")}
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                {t("Waktu")}
              </TableCell>
              <TableCell isHeader className="px-5 py-3">
                <span className="sr-only">{t("Aksi")}</span>
              </TableCell>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {table.visibleItems.length === 0 && (
              <AdminTableEmptyRow colSpan={4} filtered={Boolean(table.query)} />
            )}
            {table.visibleItems.map((message) => (
              <TableRow key={message.id}>
                <TableCell className="px-5 py-4">
                  <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                    {message.name}
                  </p>
                  <p className="text-xs text-gray-500">{message.email}</p>
                </TableCell>
                <TableCell className="max-w-xl px-5 py-4 text-sm text-gray-700 dark:text-gray-300">
                  <p className="whitespace-pre-wrap">{message.message}</p>
                </TableCell>
                <TableCell className="whitespace-nowrap px-5 py-4 text-xs text-gray-500">
                  {new Date(message.createdAt).toLocaleString(intlTag(locale), {
                    timeZone: "Asia/Jakarta",
                  })}
                </TableCell>
                <TableCell className="px-5 py-4">
                  <button
                    type="button"
                    onClick={() => handleDelete(message)}
                    disabled={busyId === message.id}
                    className="ml-auto flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 disabled:opacity-50"
                    title={t("Hapus")}
                  >
                    <TrashBinIcon className="size-4" />
                  </button>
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
