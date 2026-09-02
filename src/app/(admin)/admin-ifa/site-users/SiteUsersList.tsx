"use client";

import type { SiteUser } from "@/lib/adminApi";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import {
  AdminTableEmptyRow,
  AdminTablePagination,
  AdminTableToolbar,
  type AdminSortOption,
  useAdminTable,
} from "../_shared/AdminTableTools";

const SORTS: AdminSortOption<SiteUser>[] = [
  {
    value: "recent",
    label: "Login terbaru",
    compare: (a, b) => new Date(b.lastLoginAt).getTime() - new Date(a.lastLoginAt).getTime(),
  },
  {
    value: "first-seen",
    label: "Pengguna terbaru",
    compare: (a, b) => new Date(b.firstLoginAt).getTime() - new Date(a.firstLoginAt).getTime(),
  },
  {
    value: "logins",
    label: "Login terbanyak",
    compare: (a, b) => b.loginCount - a.loginCount,
  },
  {
    value: "name-asc",
    label: "Nama A–Z",
    compare: (a, b) => (a.name || a.email).localeCompare(b.name || b.email, "id-ID"),
  },
];

const siteUserSearchText = (item: SiteUser) =>
  [item.name, item.email, item.lastIp, item.lastCity, item.lastCountry].filter(Boolean).join(" ");

function formatDateTime(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

function formatLocation(user: SiteUser) {
  const parts = [user.lastCity, user.lastCountry].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "—";
}

export function SiteUsersList({ users }: { users: SiteUser[] }) {
  const table = useAdminTable({
    items: users,
    searchText: siteUserSearchText,
    sortOptions: SORTS,
    initialSort: "recent",
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <AdminTableToolbar state={table} sortOptions={SORTS} placeholder="Cari email, nama, IP..." />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="border-b border-gray-100 dark:border-gray-800">
            <TableRow>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                Pengguna
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                Login pertama
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                Login terakhir
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                Logout terakhir
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                IP
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-left text-xs text-gray-500">
                Lokasi
              </TableCell>
              <TableCell isHeader className="px-5 py-3 text-right text-xs text-gray-500">
                Jumlah login
              </TableCell>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-gray-100 dark:divide-gray-800">
            {table.visibleItems.length === 0 && (
              <AdminTableEmptyRow colSpan={7} filtered={Boolean(table.query)} />
            )}
            {table.visibleItems.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="px-5 py-4">
                  <p className="text-sm font-semibold text-gray-800 dark:text-white/90">
                    {user.name || user.email}
                  </p>
                  <p className="text-xs text-gray-500">{user.email}</p>
                </TableCell>
                <TableCell className="whitespace-nowrap px-5 py-4 text-xs text-gray-500">
                  {formatDateTime(user.firstLoginAt)}
                </TableCell>
                <TableCell className="whitespace-nowrap px-5 py-4 text-xs text-gray-500">
                  {formatDateTime(user.lastLoginAt)}
                </TableCell>
                <TableCell className="whitespace-nowrap px-5 py-4 text-xs text-gray-500">
                  {formatDateTime(user.lastLogoutAt)}
                </TableCell>
                <TableCell className="whitespace-nowrap px-5 py-4 text-xs text-gray-500">
                  {user.lastIp || "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap px-5 py-4 text-xs text-gray-500">
                  {formatLocation(user)}
                </TableCell>
                <TableCell className="px-5 py-4 text-right text-xs font-medium text-gray-700 dark:text-gray-300">
                  {user.loginCount}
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
