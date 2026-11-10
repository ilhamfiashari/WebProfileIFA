"use client";

import { useT } from "@/i18n/client";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";

export type AdminSortOption<T> = {
  value: string;
  label: string;
  compare: (a: T, b: T) => number;
};

export function useAdminTable<T>({
  items,
  searchText,
  sortOptions,
  initialSort,
}: {
  items: T[];
  searchText: (item: T) => string;
  sortOptions: AdminSortOption<T>[];
  initialSort: string;
}) {
  const [query, setQueryState] = useState("");
  const [sort, setSortState] = useState(initialSort);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(10);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("id");
    const matching = normalized
      ? items.filter((item) => searchText(item).toLocaleLowerCase("id").includes(normalized))
      : items.slice();
    const selectedSort = sortOptions.find((option) => option.value === sort);
    return selectedSort ? matching.sort(selectedSort.compare) : matching;
  }, [items, query, searchText, sort, sortOptions]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleItems = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return {
    query,
    sort,
    pageSize,
    currentPage,
    pageCount,
    filteredCount: filtered.length,
    visibleItems,
    setQuery(value: string) {
      setQueryState(value);
      setPage(1);
    },
    setSort(value: string) {
      setSortState(value);
      setPage(1);
    },
    setPage,
    setPageSize(value: number) {
      setPageSizeState(value);
      setPage(1);
    },
  };
}

type TableState<T> = ReturnType<typeof useAdminTable<T>>;

export function AdminTableToolbar<T>({
  state,
  sortOptions,
  placeholder,
  extraFilter,
  actions,
}: {
  state: TableState<T>;
  sortOptions: AdminSortOption<T>[];
  placeholder?: string;
  /** An additional filter control (e.g. a scheme/status dropdown) rendered
   * between the search box and the sort select. Optional — most tables
   * don't need one, so the grid only grows a column when one is passed. */
  extraFilter?: ReactNode;
  /** Page actions stay with the data controls, below the banner. */
  actions?: ReactNode;
}) {
  const t = useT();
  return (
    // flex-wrap, not a fixed grid template: the toolbar can sit next to a
    // detail panel (less width than the full page), and a rigid column
    // template would rather crush the search box to near-nothing than give
    // up space — wrapping onto a second line instead keeps every control
    // (search box included) at a readable minimum width no matter how
    // little room is actually available.
    <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 p-4 dark:border-gray-800">
      <div className="relative min-w-56 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          role="searchbox"
          value={state.query}
          onChange={(event) => state.setQuery(event.target.value)}
          placeholder={placeholder ?? t("Cari data...")}
          className="h-10 w-full rounded-lg border border-gray-300 bg-transparent pl-9 pr-9 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
        />
        {state.query && (
          <button
            type="button"
            onClick={() => state.setQuery("")}
            aria-label={t("Hapus pencarian")}
            className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/5"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      {extraFilter}
      <select
        value={state.sort}
        onChange={(event) => state.setSort(event.target.value)}
        aria-label={t("Urutkan data")}
        className="h-10 min-w-40 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
      >
        {sortOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.label)}
          </option>
        ))}
      </select>
      <select
        value={state.pageSize}
        onChange={(event) => state.setPageSize(Number(event.target.value))}
        aria-label={t("Jumlah data per halaman")}
        className="h-10 min-w-32 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-700 outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
      >
        <option value="5">{t("5 / halaman")}</option>
        <option value="10">{t("10 / halaman")}</option>
        <option value="25">{t("25 / halaman")}</option>
        <option value="50">{t("50 / halaman")}</option>
      </select>
      {actions}
    </div>
  );
}

export function AdminTablePagination<T>({ state }: { state: TableState<T> }) {
  const t = useT();
  const start = state.filteredCount === 0 ? 0 : (state.currentPage - 1) * state.pageSize + 1;
  const end = Math.min(state.currentPage * state.pageSize, state.filteredCount);

  return (
    <div className="flex flex-col gap-3 border-t border-gray-200 px-4 py-3 text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400 sm:flex-row sm:items-center sm:justify-between">
      <span>
        {t("Menampilkan {start}–{end} dari {total} data", {
          start,
          end,
          total: state.filteredCount,
        })}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => state.setPage(Math.max(1, state.currentPage - 1))}
          disabled={state.currentPage <= 1}
          className="flex h-9 items-center gap-1 rounded-lg border border-gray-300 px-3 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-700"
        >
          <ChevronLeft className="size-4" /> {t("Sebelumnya")}
        </button>
        <span className="min-w-18 text-center">
          {state.currentPage} / {state.pageCount}
        </span>
        <button
          type="button"
          onClick={() => state.setPage(Math.min(state.pageCount, state.currentPage + 1))}
          disabled={state.currentPage >= state.pageCount}
          className="flex h-9 items-center gap-1 rounded-lg border border-gray-300 px-3 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-700"
        >
          {t("Berikutnya")} <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}

export function AdminTableEmptyRow({ colSpan, filtered }: { colSpan: number; filtered: boolean }) {
  const t = useT();
  return (
    <tr>
      <td
        colSpan={colSpan}
        className="px-5 py-14 text-center text-sm text-gray-500 dark:text-gray-400"
      >
        {filtered ? t("Data tidak ditemukan.") : t("Data masih kosong.")}
      </td>
    </tr>
  );
}
