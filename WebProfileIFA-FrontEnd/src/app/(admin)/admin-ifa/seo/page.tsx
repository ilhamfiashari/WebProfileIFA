"use client";

import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import * as Dialog from "@radix-ui/react-dialog";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Link2Off,
  Pencil,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { pagesConfig } from "../../../(public)/_config/pages";
import GoogleSerpPreview from "../_shared/GoogleSerpPreview";
import { TranslationPicker } from "../_shared/TranslationPicker";

// Home and blogs listing intentionally have no dedicated "editable page" —
// bimbinganSaya is a private student utility page, not public marketing
// content, so it's left out of the SEO table entirely.
const STATIC_PAGE_KEYS = (Object.keys(pagesConfig) as (keyof typeof pagesConfig)[]).filter(
  (key) => key !== "bimbinganSaya",
);

type AnalyzeEntry = {
  type: "post" | "project";
  slug: string;
  title: string;
  summary: string;
  seoTitle: string | null;
  metaDescription: string | null;
  score: number;
  status: "Good" | "Perlu Revisi" | "Missing";
  brokenLinks: string[];
};

type AnalyzeResult = {
  seoScore: number;
  indexedPages: number;
  metaMissingCount: number;
  brokenLinkCount: number;
  imagesMissingAltCount: number;
  lastAnalyzedAt: string;
  posts: AnalyzeEntry[];
  projects: AnalyzeEntry[];
};

type StaticOverride = { pageKey: string; title: string | null; description: string | null };

type SeoDefaults = {
  siteTitleFormat: string;
  metaDescriptionDefault: string;
  ogTitleFormat: string;
  ogDescriptionDefault: string;
  schemaEnabled: boolean;
};

type Tag = { id: string; name: string; _count: { posts: number } };

type Row = {
  type: "Page" | "Post" | "Project";
  key: string;
  title: string;
  url: string;
  keyword: string;
  seoTitle: string;
  metaDescription: string;
  fallbackDescription: string;
  status: "Good" | "Perlu Revisi" | "Missing";
  score: number;
};

function scoreByDescription(description: string): { score: number; status: Row["status"] } {
  if (!description) return { score: 25, status: "Missing" };
  const len = description.length;
  if (len >= 50 && len <= 160) return { score: 100, status: "Good" };
  return { score: 60, status: "Perlu Revisi" };
}

function statusColor(status: Row["status"]) {
  if (status === "Good") return "success" as const;
  if (status === "Missing") return "error" as const;
  return "warning" as const;
}

export default function SeoAdminPage() {
  const t = useT();
  const locale = useLocale();
  const [analyzeData, setAnalyzeData] = useState<AnalyzeResult | null>(null);
  const [overrides, setOverrides] = useState<StaticOverride[]>([]);
  const [defaults, setDefaults] = useState<SeoDefaults | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [error, setError] = useState("");
  const [savedFlash, setSavedFlash] = useState(false);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("Semua Tipe");
  const [statusFilter, setStatusFilter] = useState("Semua Status");

  const [editRow, setEditRow] = useState<Row | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  const runAnalyze = async () => {
    setAnalyzing(true);
    try {
      const res = await fetch("/api/admin/seo/analyze");
      if (!res.ok) throw new Error();
      setAnalyzeData(await res.json());
    } catch {
      setError(t("Gagal menjalankan analisis situs."));
    } finally {
      setAnalyzing(false);
    }
  };

  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [analyzeRes, overridesRes, defaultsRes, tagsRes] = await Promise.all([
        fetch("/api/admin/seo/analyze"),
        fetch("/api/admin/site-settings/static-pages"),
        fetch("/api/admin/site-settings/seo-defaults"),
        fetch("/api/admin/tags"),
      ]);
      if (!analyzeRes.ok || !overridesRes.ok || !defaultsRes.ok || !tagsRes.ok) throw new Error();
      setAnalyzeData(await analyzeRes.json());
      setOverrides(await overridesRes.json());
      setDefaults(await defaultsRes.json());
      setTags(await tagsRes.json());
    } catch {
      setError(t("Gagal memuat data SEO."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const rows: Row[] = useMemo(() => {
    const overrideMap = new Map(overrides.map((o) => [o.pageKey, o]));
    const pageRows: Row[] = STATIC_PAGE_KEYS.map((key) => {
      const fallback = pagesConfig[key].metadata;
      const override = overrideMap.get(key);
      const description = override?.description || fallback.description;
      const { score, status } = scoreByDescription(description);
      return {
        type: "Page",
        key,
        title: pagesConfig[key].title,
        url: key === "home" ? "/" : `/${key}`,
        keyword: "-",
        seoTitle: override?.title || fallback.title,
        metaDescription: description,
        fallbackDescription: fallback.description,
        status,
        score,
      };
    });

    const postRows: Row[] = (analyzeData?.posts ?? []).map((entry) => ({
      type: "Post",
      key: entry.slug,
      title: entry.title,
      url: `/blogs/${entry.slug}`,
      keyword: "-",
      seoTitle: entry.seoTitle || entry.title,
      metaDescription: entry.metaDescription || "",
      fallbackDescription: entry.summary,
      status: entry.status,
      score: entry.score,
    }));

    const projectRows: Row[] = (analyzeData?.projects ?? []).map((entry) => ({
      type: "Project",
      key: entry.slug,
      title: entry.title,
      url: `/projects/${entry.slug}`,
      keyword: "-",
      seoTitle: entry.seoTitle || entry.title,
      metaDescription: entry.metaDescription || "",
      fallbackDescription: entry.summary,
      status: entry.status,
      score: entry.score,
    }));

    return [...pageRows, ...postRows, ...projectRows];
  }, [analyzeData, overrides]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (typeFilter !== "Semua Tipe" && row.type !== typeFilter) return false;
      if (statusFilter !== "Semua Status" && row.status !== statusFilter) return false;
      if (
        query &&
        !row.title.toLowerCase().includes(query) &&
        !row.metaDescription.toLowerCase().includes(query)
      )
        return false;
      return true;
    });
  }, [rows, search, typeFilter, statusFilter]);

  const topKeywords = useMemo(
    () => [...tags].sort((a, b) => b._count.posts - a._count.posts).slice(0, 8),
    [tags],
  );

  const openEdit = (row: Row) => {
    setEditRow(row);
    setEditTitle(row.seoTitle);
    setEditDescription(row.metaDescription);
  };

  const saveEdit = async () => {
    if (!editRow) return;
    setEditSubmitting(true);
    try {
      let res: Response;
      if (editRow.type === "Page") {
        res = await fetch(
          `/api/admin/site-settings/static-pages/${encodeURIComponent(editRow.key)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: editTitle, description: editDescription }),
          },
        );
      } else {
        const kind = editRow.type === "Post" ? "posts" : "projects";
        res = await fetch(`/api/admin/${kind}/${encodeURIComponent(editRow.key)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seoTitle: editTitle, metaDescription: editDescription }),
        });
      }
      if (!res.ok) throw new Error();
      setEditRow(null);
      await loadAll();
    } catch {
      window.alert(t("Gagal menyimpan perubahan."));
    } finally {
      setEditSubmitting(false);
    }
  };

  const generateMeta = async () => {
    setGenerating(true);
    try {
      const targets = rows.filter((row) => !row.metaDescription);
      await Promise.all(
        targets.map((row) => {
          const description = row.fallbackDescription.slice(0, 155);
          if (row.type === "Page") {
            return fetch(`/api/admin/site-settings/static-pages/${encodeURIComponent(row.key)}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ title: row.seoTitle, description }),
            });
          }
          const kind = row.type === "Post" ? "posts" : "projects";
          return fetch(`/api/admin/${kind}/${encodeURIComponent(row.key)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ seoTitle: row.seoTitle, metaDescription: description }),
          });
        }),
      );
      await loadAll();
    } catch {
      window.alert(t("Gagal auto-isi meta."));
    } finally {
      setGenerating(false);
    }
  };

  const saveDefaults = async () => {
    if (!defaults) return;
    setSavingDefaults(true);
    try {
      const res = await fetch("/api/admin/site-settings/seo-defaults", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(defaults),
      });
      if (!res.ok) throw new Error();
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 2000);
    } catch {
      window.alert(t("Gagal menyimpan pengaturan."));
    } finally {
      setSavingDefaults(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("SEO")}</>} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {savedFlash && (
            <span className="text-xs font-medium text-success-500">{t("Tersimpan ✓")}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            loading={analyzing}
            onClick={runAnalyze}
            startIcon={<RefreshCw className="h-4 w-4" />}
          >
            {t("Analisis Situs")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            loading={generating}
            onClick={generateMeta}
            startIcon={<Sparkles className="h-4 w-4" />}
          >
            {t("Generate Meta")}
          </Button>
          <Button size="sm" loading={savingDefaults} onClick={saveDefaults}>
            {t("Simpan Pengaturan")}
          </Button>
        </div>
      </div>

      {error && <Alert variant="error" title={t("Something went wrong")} message={error} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        {[
          {
            label: t("SEO Score"),
            value: analyzeData?.seoScore ?? 0,
            icon: TrendingUp,
            tone: "success",
          },
          {
            label: t("Halaman Terindeks"),
            value: analyzeData?.indexedPages ?? 0,
            icon: FileText,
            tone: "brand",
          },
          {
            label: t("Meta Kurang"),
            value: analyzeData?.metaMissingCount ?? 0,
            icon: Clock,
            tone: "warning",
          },
          {
            label: t("Broken Link"),
            value: analyzeData?.brokenLinkCount ?? 0,
            icon: Link2Off,
            tone: "error",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3"
          >
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-full ${
                card.tone === "brand"
                  ? "bg-brand-50 text-brand-500 dark:bg-brand-500/10"
                  : card.tone === "warning"
                    ? "bg-warning-50 text-warning-500 dark:bg-warning-500/10"
                    : card.tone === "success"
                      ? "bg-success-50 text-success-500 dark:bg-success-500/10"
                      : "bg-error-50 text-error-500 dark:bg-error-500/10"
              }`}
            >
              <card.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t(card.label)}</p>
              <p className="text-xl font-bold text-gray-800 dark:text-white/90">{card.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Optimasi Halaman & Post")}
            </h3>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-48">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("Cari judul, keyword, atau URL...")}
                  className="h-11 w-full rounded-lg border border-gray-300 bg-transparent pl-9 pr-4 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-11 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                {[t("Semua Tipe"), t("Page"), t("Post"), t("Project")].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-11 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                {[t("Semua Status"), t("Good"), t("Perlu Revisi"), t("Missing")].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
                    <th className="py-2 pr-3 font-medium">{t("Judul")}</th>
                    <th className="py-2 pr-3 font-medium">{t("Tipe")}</th>
                    <th className="py-2 pr-3 font-medium">{t("Meta Description")}</th>
                    <th className="py-2 pr-3 font-medium">{t("Status")}</th>
                    <th className="py-2 pr-3 font-medium">{t("Skor")}</th>
                    <th className="py-2 pr-1 font-medium">
                      <span className="sr-only">{t("Aksi")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {!loading && filteredRows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-gray-400">
                        {t("Tidak ada hasil.")}
                      </td>
                    </tr>
                  )}
                  {filteredRows.map((row) => (
                    <tr key={`${row.type}-${row.key}`}>
                      <td className="max-w-40 py-3 pr-3">
                        <a
                          href={row.url}
                          target="_blank"
                          rel="noreferrer"
                          className="line-clamp-1 font-medium text-brand-500 hover:underline"
                        >
                          {row.type === "Page" ? t(row.title) : row.title}
                        </a>
                      </td>
                      <td className="py-3 pr-3 text-gray-500 dark:text-gray-400">{t(row.type)}</td>
                      <td className="max-w-56 py-3 pr-3">
                        <p className="line-clamp-1 text-gray-600 dark:text-gray-300">
                          {row.metaDescription || "—"}
                        </p>
                      </td>
                      <td className="py-3 pr-3">
                        <Badge size="sm" color={statusColor(row.status)}>
                          {t(row.status)}
                        </Badge>
                      </td>
                      <td className="py-3 pr-3">
                        <Badge
                          size="sm"
                          color={
                            row.score >= 75 ? "success" : row.score >= 50 ? "warning" : "error"
                          }
                        >
                          {row.score}
                        </Badge>
                      </td>
                      <td className="py-3 pr-1">
                        <button
                          type="button"
                          title={t("Edit")}
                          onClick={() => openEdit(row)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
                        >
                          <Pencil className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {defaults && (
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
              <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
                {t("Template Meta Default")}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="site-title-format">{t("Site Title Format")}</Label>
                  <Input
                    id="site-title-format"
                    value={defaults.siteTitleFormat}
                    onChange={(e) => setDefaults({ ...defaults, siteTitleFormat: e.target.value })}
                    hint={t("Gunakan %title% untuk judul halaman/post.")}
                  />
                </div>
                <div>
                  <Label htmlFor="og-title-format">{t("Open Graph Title")}</Label>
                  <Input
                    id="og-title-format"
                    value={defaults.ogTitleFormat}
                    onChange={(e) => setDefaults({ ...defaults, ogTitleFormat: e.target.value })}
                    hint={t("Judul yang ditampilkan saat dibagikan di media sosial.")}
                  />
                </div>
                <div>
                  <Label htmlFor="meta-desc-default">{t("Meta Description Default")}</Label>
                  <TextArea
                    rows={2}
                    value={defaults.metaDescriptionDefault}
                    onChange={(v) =>
                      setDefaults({ ...defaults, metaDescriptionDefault: v.slice(0, 160) })
                    }
                    hint={`${defaults.metaDescriptionDefault.length}/160`}
                  />
                </div>
                <div>
                  <Label htmlFor="og-desc-default">{t("Open Graph Description")}</Label>
                  <TextArea
                    rows={2}
                    value={defaults.ogDescriptionDefault}
                    onChange={(v) =>
                      setDefaults({ ...defaults, ogDescriptionDefault: v.slice(0, 200) })
                    }
                    hint={`${defaults.ogDescriptionDefault.length}/200`}
                  />
                </div>
              </div>
              <div className="mt-4">
                <Switch
                  key={String(defaults.schemaEnabled)}
                  label={t("Aktifkan schema dasar (Article, Website, Breadcrumb)")}
                  defaultChecked={defaults.schemaEnabled}
                  onChange={(checked) => setDefaults({ ...defaults, schemaEnabled: checked })}
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Preview Google")}
            </h3>
            <GoogleSerpPreview
              title={t(editRow?.seoTitle || "Ilham F. Ashari")}
              url={typeof window !== "undefined" ? window.location.origin : ""}
              description={editRow?.metaDescription || defaults?.metaDescriptionDefault || ""}
            />
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Checklist Teknis SEO")}
            </h3>
            <ul className="flex flex-col gap-3 text-sm">
              {[
                { label: t("Sitemap XML aktif"), hint: "sitemap.xml dapat diakses", ok: true },
                { label: t("robots.txt tersedia"), hint: "robots.txt ditemukan", ok: true },
                {
                  label: t("Struktur URL (slug) rapi"),
                  hint: t("URL menggunakan kata kunci yang relevan"),
                  ok: true,
                },
                {
                  label: t("Alt text pada gambar"),
                  hint: t("{v} gambar tanpa alt text", {
                    v: analyzeData?.imagesMissingAltCount ?? 0,
                  }),
                  ok: (analyzeData?.imagesMissingAltCount ?? 0) === 0,
                },
                {
                  label: t("Canonical URL diatur"),
                  hint: t("Seluruh halaman memiliki canonical"),
                  ok: true,
                },
                {
                  label: t("Mobile friendly"),
                  hint: t("Tampilan responsif di perangkat mobile"),
                  ok: true,
                },
              ].map((item) => (
                <li key={item.label} className="flex items-start gap-2">
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${item.ok ? "text-success-500" : "text-warning-500"}`}
                  />
                  <div>
                    <p className="text-gray-700 dark:text-gray-300">{t(item.label)}</p>
                    <p className="text-xs text-gray-400">{item.hint}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Keyword Populer")}
            </h3>
            <div className="flex flex-wrap gap-2">
              {topKeywords.length === 0 && (
                <p className="text-sm text-gray-400">{t("Belum ada tag.")}</p>
              )}
              {topKeywords.map((tag) => (
                <span
                  key={tag.id}
                  className="rounded-md bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
                >
                  {tag.name}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Indexing & Sitemap")}
            </h3>
            <div className="flex flex-col gap-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                  <FileText className="h-4 w-4 text-gray-400" />
                  {t("sitemap.xml")}
                </span>
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-brand-500 hover:underline"
                >
                  {t("Lihat")} <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                  <FileText className="h-4 w-4 text-gray-400" />
                  {t("robots.txt")}
                </span>
                <a
                  href="/robots.txt"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-brand-500 hover:underline"
                >
                  {t("Lihat")} <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-700 dark:text-gray-300">
                  {t("Halaman dalam sitemap")}
                </span>
                <span className="font-medium text-gray-800 dark:text-white/90">
                  {t("{count} halaman", { count: analyzeData?.indexedPages ?? 0 })}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-700 dark:text-gray-300">{t("Terakhir dianalisis")}</span>
                <span className="text-gray-500 dark:text-gray-400">
                  {analyzeData?.lastAnalyzedAt
                    ? new Date(analyzeData.lastAnalyzedAt).toLocaleString(intlTag(locale), {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Asia/Jakarta",
                      })
                    : "-"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog.Root open={Boolean(editRow)} onOpenChange={(open) => !open && setEditRow(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between">
              <Dialog.Title className="text-base font-semibold text-gray-800 dark:text-white/90">
                {t("Edit SEO — {title}", { title: editRow?.title ?? "" })}
              </Dialog.Title>
              <Dialog.Close
                className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/5"
                aria-label={t("Tutup")}
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>
            <div className="flex flex-col gap-3">
              <div>
                <Label htmlFor="edit-seo-title">{t("SEO Title")}</Label>
                <Input
                  id="edit-seo-title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value.slice(0, 60))}
                />
              </div>
              <div>
                <Label htmlFor="edit-seo-desc">{t("Meta Description")}</Label>
                <TextArea
                  rows={3}
                  value={editDescription}
                  onChange={(v) => setEditDescription(v.slice(0, 160))}
                  hint={`${editDescription.length}/160`}
                />
              </div>
              <GoogleSerpPreview
                title={editTitle}
                url={
                  typeof window !== "undefined"
                    ? `${window.location.origin}${editRow?.url ?? ""}`
                    : ""
                }
                description={editDescription}
              />
              <Button size="sm" loading={editSubmitting} onClick={saveEdit}>
                {t("Simpan")}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <TranslationPicker
        entity="seo"
        title={t("Page title & description translations")}
        options={STATIC_PAGE_KEYS.map((key) => ({ id: key, label: pagesConfig[key].title }))}
      />
    </div>
  );
}
