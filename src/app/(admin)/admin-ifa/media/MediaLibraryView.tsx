"use client";

import {
  Check,
  Copy,
  ExternalLink,
  File as FileGlyph,
  FileText,
  Grid2X2,
  Image as ImageGlyph,
  Link2,
  List,
  Pencil,
  Search,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Locale, intlTag } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";

type Usage = { type: string; label: string };
type MediaItem = {
  id: string;
  kind: "image" | "document" | "drive";
  name: string;
  ext: string;
  size: number | null;
  url: string;
  createdAt: string;
  owner: string | null;
  usedIn: Usage[];
  altText: string | null;
  description: string | null;
};
type MediaResponse = {
  items: MediaItem[];
  total: number;
  page: number;
  pageSize: number;
  counts: { all: number; image: number; document: number; drive: number };
  exts: string[];
  storage: { usedBytes: number; limitBytes: number };
};

const PAGE_SIZE = 12;
const MAX_UPLOAD_BYTES = 1024 * 1024;

const TABS = [
  { key: "", label: msg("Semua File"), icon: FileGlyph, count: "all" },
  { key: "image", label: msg("Gambar"), icon: ImageGlyph, count: "image" },
  { key: "document", label: msg("Dokumen"), icon: FileText, count: "document" },
  { key: "drive", label: msg("Link Drive"), icon: Link2, count: "drive" },
] as const;

const PERIODS = [
  { key: "", label: msg("Semua Tanggal") },
  { key: "today", label: msg("Hari ini") },
  { key: "7d", label: msg("7 hari terakhir") },
  { key: "30d", label: msg("30 hari terakhir") },
  { key: "365d", label: msg("1 tahun terakhir") },
] as const;

const SORTS = [
  { key: "newest", label: msg("Urutkan: Terbaru") },
  { key: "oldest", label: msg("Urutkan: Terlama") },
  { key: "name", label: msg("Urutkan: Nama") },
  { key: "size", label: msg("Urutkan: Ukuran") },
] as const;

const USAGE_LABELS: Record<string, string> = {
  post: msg("Post"),
  project: msg("Proyek"),
  course: msg("Mata kuliah"),
  certification: msg("Sertifikasi"),
  experience: msg("Pengalaman"),
  progress: msg("Riwayat bimbingan"),
  plagiarism: msg("Cek plagiarisme"),
  document: msg("Dokumen TA"),
  material: msg("Materi kuliah"),
};

function formatSize(bytes: number | null) {
  if (bytes === null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

const formatDay = (locale: Locale, value: string) =>
  new Intl.DateTimeFormat(intlTag(locale), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));

function Glyph({ item, large = false }: { item: MediaItem; large?: boolean }) {
  const box = large ? "h-20 w-20" : "h-14 w-14";
  const icon = large ? "h-9 w-9" : "h-6 w-6";
  if (item.kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail of a public upload
      <img
        src={item.url}
        alt={item.altText ?? ""}
        loading="lazy"
        className="h-full w-full object-cover"
      />
    );
  }
  if (item.kind === "drive") {
    return (
      <span
        className={`flex ${box} items-center justify-center rounded-2xl bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15`}
      >
        <Link2 className={icon} />
      </span>
    );
  }
  const tone =
    item.ext === "pdf"
      ? "bg-error-50 text-error-600 dark:bg-error-500/15"
      : "bg-brand-50 text-brand-600 dark:bg-brand-500/15";
  return (
    <span className={`flex ${box} items-center justify-center rounded-2xl ${tone}`}>
      <FileText className={icon} />
    </span>
  );
}

const selectClass =
  "h-11 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

export function MediaLibraryView() {
  const t = useT();
  const locale = useLocale();
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [ext, setExt] = useState("");
  const [period, setPeriod] = useState("");
  const [sort, setSort] = useState("newest");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<MediaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<MediaItem | null>(null);
  const [alt, setAlt] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ sort, page: String(page), pageSize: String(PAGE_SIZE) });
    if (type) params.set("type", type);
    if (query) params.set("q", query);
    if (ext) params.set("ext", ext);
    if (period) params.set("period", period);
    setLoading(true);
    setError("");
    fetch(`/api/admin/media?${params}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setData((await res.json()) as MediaResponse);
      })
      .catch((caught) => {
        if ((caught as Error).name !== "AbortError") setError(t("Daftar file tidak bisa dimuat."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [type, query, ext, period, sort, page, reload, t]);

  const open = useCallback((item: MediaItem) => {
    setActive(item);
    setAlt(item.altText ?? "");
    setDescription(item.description ?? "");
    setCopied(false);
  }, []);

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const absolute = (item: MediaItem) =>
    item.url.startsWith("http") ? item.url : `${window.location.origin}${item.url}`;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError(t("Tautan tidak bisa disalin."));
    }
  };

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError("");
    setNotice("");
    let done = 0;
    for (const file of Array.from(files)) {
      if (file.size > MAX_UPLOAD_BYTES) {
        setError(t("{name} lebih dari 1 MB dan dilewati.", { name: file.name }));
        continue;
      }
      const body = new FormData();
      body.set("file", file);
      try {
        const res = await fetch("/api/admin/uploads/image", { method: "POST", body });
        if (!res.ok) {
          const problem = await res.json().catch(() => null);
          throw new Error(problem?.message || "");
        }
        done += 1;
      } catch (caught) {
        setError(
          t("{name} gagal diunggah. Hanya PNG dan JPG.", { name: file.name }) +
            (caught instanceof Error && caught.message ? ` (${caught.message})` : ""),
        );
      }
    }
    if (fileInput.current) fileInput.current.value = "";
    if (done > 0) {
      setNotice(t("{count} gambar diunggah.", { count: done }));
      setType("");
      setSort("newest");
      setPage(1);
      setReload((n) => n + 1);
    }
    setUploading(false);
  };

  const saveDetails = async () => {
    if (!active || active.kind !== "image") return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/media/images/${encodeURIComponent(active.name)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ altText: alt, description }),
      });
      if (!res.ok) throw new Error();
      setNotice(t("Detail file disimpan."));
      setReload((n) => n + 1);
    } catch {
      setError(t("Detail file gagal disimpan."));
    } finally {
      setSaving(false);
    }
  };

  const removeImages = async (items: MediaItem[]) => {
    const images = items.filter((item) => item.kind === "image");
    if (images.length === 0) return;
    if (
      !window.confirm(
        t("Hapus permanen {count} gambar? File tidak bisa dikembalikan.", { count: images.length }),
      )
    ) {
      return;
    }
    setError("");
    setNotice("");
    let removed = 0;
    for (const image of images) {
      const res = await fetch(`/api/admin/media/images/${encodeURIComponent(image.name)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        removed += 1;
      } else {
        const problem = await res.json().catch(() => null);
        setError(
          t("{name} tidak dihapus: masih dipakai atau gagal dihapus.", { name: image.name }) +
            (problem?.message ? ` ${problem.message}` : ""),
        );
      }
    }
    if (removed > 0) {
      setNotice(t("{count} gambar dihapus.", { count: removed }));
      setSelected(new Set());
      setActive(null);
      setReload((n) => n + 1);
    }
  };

  const items = useMemo(() => data?.items ?? [], [data]);
  const chosen = items.filter((item) => selected.has(item.id));
  const chosenBytes = chosen.reduce((sum, item) => sum + (item.size ?? 0), 0);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const pageNumbers = Array.from({ length: Math.min(5, totalPages) }, (_, index) => {
    const start = Math.max(1, Math.min(page - 2, totalPages - 4));
    return start + index;
  });
  const storage = data?.storage;
  const percent =
    storage && storage.limitBytes > 0
      ? Math.min(100, Math.round((storage.usedBytes / storage.limitBytes) * 100))
      : 0;
  const usageText = (use: Usage) =>
    use.label
      ? `${t(USAGE_LABELS[use.type] ?? use.type)}: ${use.label}`
      : t(USAGE_LABELS[use.type] ?? use.type);

  const meta = (item: MediaItem) =>
    [item.kind === "drive" ? null : formatSize(item.size), formatDay(locale, item.createdAt)]
      .filter(Boolean)
      .join(" • ");

  const changeFilter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
            {t("Media Library")}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t("Kelola semua file di website: gambar, dokumen mahasiswa, dan link Drive.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {storage && (
            <div className="w-56" aria-label={t("Penyimpanan")}>
              <div className="flex justify-between text-xs text-gray-600 dark:text-gray-300">
                <span>
                  {t("{used} dari {limit}", {
                    used: formatSize(storage.usedBytes),
                    limit: formatSize(storage.limitBytes),
                  })}
                </span>
                <span>{percent}%</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                <div
                  className="h-full rounded-full bg-brand-500"
                  style={{ width: `${Math.max(percent, 1)}%` }}
                />
              </div>
            </div>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg"
            multiple
            className="hidden"
            onChange={(e) => void upload(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={uploading}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-60"
          >
            <UploadCloud className="h-4 w-4" />
            {uploading ? t("Mengunggah…") : t("Upload File")}
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-error-600">{error}</p>}
      {notice && <p className="text-sm text-success-600">{notice}</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div
            className="flex gap-1 overflow-x-auto rounded-2xl border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-white/3"
            role="tablist"
          >
            {TABS.map(({ key, label, icon: Icon, count }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={type === key}
                onClick={() => {
                  setType(key);
                  setExt("");
                  setPage(1);
                }}
                className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                  type === key
                    ? "bg-brand-50 text-brand-600 dark:bg-brand-500/15"
                    : "text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t(label)}
                {data && <span className="text-xs opacity-70">{data.counts[count]}</span>}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("Cari file, nama mahasiswa…")}
                  aria-label={t("Cari file, nama mahasiswa…")}
                  className={`${selectClass} w-full pl-9`}
                />
              </div>
              <select
                aria-label={t("Semua Tipe")}
                value={ext}
                onChange={(e) => changeFilter(setExt)(e.target.value)}
                className={selectClass}
              >
                <option value="">{t("Semua Tipe")}</option>
                {(data?.exts ?? []).map((value) => (
                  <option key={value} value={value}>
                    {value === "drive" ? t("Link Drive") : value.toUpperCase()}
                  </option>
                ))}
              </select>
              <select
                aria-label={t("Semua Tanggal")}
                value={period}
                onChange={(e) => changeFilter(setPeriod)(e.target.value)}
                className={selectClass}
              >
                {PERIODS.map((item) => (
                  <option key={item.key} value={item.key}>
                    {t(item.label)}
                  </option>
                ))}
              </select>
              <select
                aria-label={t("Urutkan")}
                value={sort}
                onChange={(e) => changeFilter(setSort)(e.target.value)}
                className={selectClass}
              >
                {SORTS.map((item) => (
                  <option key={item.key} value={item.key}>
                    {t(item.label)}
                  </option>
                ))}
              </select>
              <div className="flex gap-1">
                {(
                  [
                    ["grid", Grid2X2, msg("Tampilan grid")],
                    ["list", List, msg("Tampilan daftar")],
                  ] as const
                ).map(([mode, Icon, label]) => (
                  <button
                    key={mode}
                    type="button"
                    aria-label={t(label)}
                    aria-pressed={view === mode}
                    onClick={() => setView(mode)}
                    className={`flex h-11 w-11 items-center justify-center rounded-lg border ${
                      view === mode
                        ? "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15"
                        : "border-gray-300 text-gray-500 dark:border-gray-700"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>

            <div className={`mt-4 ${loading ? "opacity-60" : ""}`}>
              {items.length === 0 && !loading && (
                <p className="py-16 text-center text-sm text-gray-500">
                  {t("Tidak ada file yang cocok.")}
                </p>
              )}

              {view === "grid" ? (
                <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 2xl:grid-cols-4">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className={`group relative overflow-hidden rounded-xl border bg-white dark:bg-gray-900 ${
                        active?.id === item.id
                          ? "border-brand-500 ring-2 ring-brand-500/30"
                          : "border-gray-200 dark:border-gray-800"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(item.id)}
                        onChange={() => toggle(item.id)}
                        aria-label={t("Pilih {name}", { name: item.name })}
                        className="absolute left-2 top-2 z-10 h-4 w-4"
                      />
                      <button
                        type="button"
                        onClick={() => open(item)}
                        className="block w-full text-left"
                      >
                        <span className="flex aspect-4/3 items-center justify-center overflow-hidden bg-gray-50 dark:bg-white/5">
                          <Glyph item={item} />
                        </span>
                        <span className="block p-3">
                          <span className="block truncate text-sm font-medium text-gray-800 dark:text-white/90">
                            {item.name}
                          </span>
                          <span className="block truncate text-xs text-gray-500">
                            {item.owner ?? meta(item)}
                          </span>
                          {item.owner && (
                            <span className="block truncate text-xs text-gray-400">
                              {meta(item)}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="border-b border-gray-100 text-xs text-gray-500 dark:border-gray-800">
                      <tr>
                        <th className="w-10 px-2 py-3" />
                        {[msg("Nama"), msg("Pemilik"), msg("Ukuran"), msg("Tanggal")].map(
                          (head) => (
                            <th key={head} className="px-3 py-3 font-medium">
                              {t(head)}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => (
                        <tr
                          key={item.id}
                          onClick={() => open(item)}
                          className={`cursor-pointer border-b border-gray-100 last:border-0 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/5 ${
                            active?.id === item.id ? "bg-brand-50/60 dark:bg-brand-500/10" : ""
                          }`}
                        >
                          <td className="px-2 py-3" onClick={(event) => event.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={selected.has(item.id)}
                              onChange={() => toggle(item.id)}
                              aria-label={t("Pilih {name}", { name: item.name })}
                              className="h-4 w-4"
                            />
                          </td>
                          <td className="max-w-64 truncate px-3 py-3 font-medium text-gray-800 dark:text-white/90">
                            {item.name}
                          </td>
                          <td className="px-3 py-3 text-gray-600 dark:text-gray-300">
                            {item.owner ?? "—"}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                            {item.kind === "drive" ? t("Link Drive") : formatSize(item.size)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-gray-600 dark:text-gray-300">
                            {formatDay(locale, item.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-h-11 items-center gap-3">
                {chosen.length > 0 ? (
                  <>
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      {t("{count} file dipilih", { count: chosen.length })}
                      {chosenBytes > 0 && (
                        <span className="ml-1 text-gray-500">({formatSize(chosenBytes)})</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => copy(chosen.map(absolute).join("\n"))}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {t("Salin tautan")}
                    </button>
                    {chosen.some((item) => item.kind === "image") && (
                      <button
                        type="button"
                        onClick={() => removeImages(chosen)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-error-200 px-3 text-sm text-error-600 dark:border-error-500/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t("Hapus gambar")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelected(new Set())}
                      className="text-sm text-gray-500 hover:text-gray-700"
                    >
                      {t("Batal pilih")}
                    </button>
                  </>
                ) : (
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    {data ? t("{count} file", { count: data.total }) : ""}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  aria-label={t("Halaman sebelumnya")}
                  className="h-9 rounded-lg border border-gray-300 px-3 text-sm disabled:opacity-40 dark:border-gray-700"
                >
                  ‹
                </button>
                {pageNumbers.map((number) => (
                  <button
                    key={number}
                    type="button"
                    onClick={() => setPage(number)}
                    aria-current={number === page ? "page" : undefined}
                    className={`h-9 min-w-9 rounded-lg px-3 text-sm ${number === page ? "bg-brand-500 font-semibold text-white" : "border border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-300"}`}
                  >
                    {number}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  aria-label={t("Halaman berikutnya")}
                  className="h-9 rounded-lg border border-gray-300 px-3 text-sm disabled:opacity-40 dark:border-gray-700"
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        </div>

        <aside className="h-fit rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              {t("Detail File")}
            </h2>
            {active && (
              <button
                type="button"
                onClick={() => setActive(null)}
                aria-label={t("Tutup")}
                className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {!active ? (
            <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
              {t("Pilih file untuk melihat detailnya.")}
            </p>
          ) : (
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-gray-50 dark:bg-white/5">
                <Glyph item={active} large />
              </div>
              <div>
                <p className="break-all font-semibold text-gray-800 dark:text-white/90">
                  {active.name}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  {meta(active)}
                  {active.kind !== "drive" && ` • ${active.ext.toUpperCase()}`}
                </p>
                {active.owner && (
                  <p className="mt-1 text-xs text-gray-500">
                    {t("Milik")}: {active.owner}
                  </p>
                )}
              </div>

              <div>
                <p className="mb-1 text-xs font-medium text-gray-500">{t("URL File")}</p>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={absolute(active)}
                    aria-label={t("URL File")}
                    className={`${selectClass} h-10 min-w-0 flex-1 text-xs`}
                  />
                  <button
                    type="button"
                    onClick={() => copy(absolute(active))}
                    aria-label={t("Salin tautan")}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-300 dark:border-gray-700"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-success-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {active.kind === "image" && (
                <>
                  <div>
                    <label
                      htmlFor="media-alt"
                      className="mb-1 block text-xs font-medium text-gray-500"
                    >
                      {t("Alt Text")}
                    </label>
                    <input
                      id="media-alt"
                      value={alt}
                      onChange={(e) => setAlt(e.target.value)}
                      maxLength={200}
                      className={`${selectClass} w-full`}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="media-desc"
                      className="mb-1 block text-xs font-medium text-gray-500"
                    >
                      {t("Deskripsi")}
                    </label>
                    <textarea
                      id="media-desc"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      maxLength={1000}
                      rows={3}
                      className={`${selectClass} h-auto w-full py-2`}
                    />
                  </div>
                </>
              )}

              <div>
                <p className="mb-1.5 text-xs font-medium text-gray-500">{t("Digunakan di")}</p>
                {active.usedIn.length === 0 ? (
                  <p className="text-xs text-gray-400">{t("Belum dipakai di mana pun.")}</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {active.usedIn.map((use) => (
                      <span
                        key={`${use.type}:${use.label}`}
                        className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/15"
                      >
                        {usageText(use)}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {active.kind === "image" ? (
                <>
                  <button
                    type="button"
                    onClick={saveDetails}
                    disabled={saving}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-60"
                  >
                    <Pencil className="h-4 w-4" />
                    {saving ? t("Menyimpan…") : t("Simpan Detail")}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeImages([active])}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-error-300 text-sm font-medium text-error-600 hover:bg-error-50 dark:border-error-500/40"
                  >
                    <Trash2 className="h-4 w-4" />
                    {t("Hapus Permanen")}
                  </button>
                </>
              ) : (
                <a
                  href={active.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white hover:bg-brand-600"
                >
                  <ExternalLink className="h-4 w-4" />
                  {active.kind === "drive" ? t("Buka Link") : t("Buka File")}
                </a>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
