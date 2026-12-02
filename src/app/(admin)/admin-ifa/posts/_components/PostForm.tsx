"use client";

import ImageUploadField from "@/components/form/ImageUploadField";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import { CustomMDX } from "@/components/mdx";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useLocale, useT } from "@/i18n/client";
import { intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Check,
  ChevronDown,
  CalendarDays,
  FileText,
  FolderTree,
  History,
  Home,
  ImageIcon,
  Save,
  Send,
  Settings2,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import GoogleSerpPreview from "../../_shared/GoogleSerpPreview";
import MediaPickerModal from "../../_shared/MediaPickerModal";
import { RichTextEditor } from "../../_shared/RichTextEditor";
import { CollapsibleCard } from "./CollapsibleCard";
import { RelatedPostsCard } from "./RelatedPostsCard";
import {
  type PostReference,
  ReferencesCard,
  toFormReferences,
  toPayloadReferences,
} from "./ReferencesCard";
import { SeoAnalysisCard } from "./SeoAnalysisCard";
import { VersionHistoryDrawer } from "./VersionHistoryDrawer";
import { TITLE_MAX } from "./seo-analysis";

const AUTOSAVE_DELAY_MS = 2000;

type Status = "draft" | "scheduled" | "published";

type CategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
  _count?: { posts: number };
};

type TagOption = { id: string; name: string; _count?: { posts: number } };

const POPULAR_LIMIT = 10;

type PostValues = {
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string;
  tags: string[];
  categoryIds: string[];
  status: Status;
  scheduledDate: string;
  scheduledTime: string;
  seoTitle: string;
  metaDescription: string;
  commentsEnabled: boolean;
  references: PostReference[];
  relatedSlugs: string[];
};

export type PostFormInitial = {
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string;
  tags: string[];
  categoryIds: string[];
  published: boolean;
  scheduledAt: string | null;
  seoTitle: string;
  metaDescription: string;
  commentsEnabled: boolean;
  /** When the post was last saved, for the editor footer. */
  updatedAt?: string | null;
  references?: { title: string; authors?: string; year?: string; url?: string }[];
  /** The chosen related articles, with titles so the editor can name them. */
  related?: { slug: string; title: string }[];
  revisionCount?: number;
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function fromInitial(initial?: Partial<PostFormInitial>): PostValues {
  const scheduled = initial?.scheduledAt ? new Date(initial.scheduledAt) : null;
  return {
    slug: initial?.slug ?? "",
    title: initial?.title ?? "",
    summary: initial?.summary ?? "",
    content: initial?.content ?? "",
    image: initial?.image ?? "",
    tags: initial?.tags ?? [],
    categoryIds: initial?.categoryIds ?? [],
    status: initial?.published ? "published" : scheduled ? "scheduled" : "draft",
    scheduledDate: scheduled ? scheduled.toISOString().slice(0, 10) : "",
    scheduledTime: scheduled ? scheduled.toISOString().slice(11, 16) : "",
    seoTitle: initial?.seoTitle ?? "",
    metaDescription: initial?.metaDescription ?? "",
    commentsEnabled: initial?.commentsEnabled ?? true,
    references: toFormReferences(initial?.references),
    relatedSlugs: (initial?.related ?? []).map((item) => item.slug),
  };
}

function buildPayload(values: PostValues, versionLabel?: string): Record<string, unknown> {
  const scheduledAt =
    values.status === "scheduled" && values.scheduledDate
      ? new Date(`${values.scheduledDate}T${values.scheduledTime || "00:00"}:00`).toISOString()
      : null;

  return {
    slug: values.slug,
    title: values.title,
    summary: values.summary,
    content: values.content,
    image: values.image || undefined,
    tagNames: values.tags,
    categoryIds: values.categoryIds,
    seoTitle: values.seoTitle || undefined,
    metaDescription: values.metaDescription || undefined,
    published: values.status === "published",
    scheduledAt,
    commentsEnabled: values.commentsEnabled,
    references: toPayloadReferences(values.references),
    relatedSlugs: values.relatedSlugs,
    versionLabel: versionLabel || undefined,
  };
}

/** Categories sorted so children immediately follow their parent, for a
 * flat indented checkbox list. */
function orderCategoriesForDisplay(
  categories: CategoryOption[],
): { category: CategoryOption; depth: number }[] {
  const byParent = new Map<string | null, CategoryOption[]>();
  for (const category of categories) {
    const key = category.parentId;
    byParent.set(key, [...(byParent.get(key) ?? []), category]);
  }
  const rows: { category: CategoryOption; depth: number }[] = [];
  const visit = (parentId: string | null, depth: number) => {
    for (const category of byParent.get(parentId) ?? []) {
      rows.push({ category, depth });
      visit(category.id, depth + 1);
    }
  };
  visit(null, 0);
  return rows;
}

export function PostForm({
  heading,
  initial,
  originalSlug,
  belowMain,
}: {
  heading: string;
  initial?: Partial<PostFormInitial>;
  originalSlug?: string;
  /** Rendered under the main card, in the same column. */
  belowMain?: React.ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const isEdit = Boolean(originalSlug);
  const [values, setValues] = useState<PostValues>(() => fromInitial(initial));
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewWidth, setPreviewWidth] = useState<"desktop" | "mobile">("desktop");
  const [autosaveState, setAutosaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [revisionCount, setRevisionCount] = useState(initial?.revisionCount ?? 0);
  // A new post has nowhere to autosave to yet, so its draft is kept in this browser.
  const [localDraft, setLocalDraft] = useState<PostValues | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<CategoryOption[]>([]);
  const [categoryTab, setCategoryTab] = useState<"all" | "popular">("all");
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryError, setCategoryError] = useState("");
  const [tagOptions, setTagOptions] = useState<TagOption[]>([]);
  const [tagDraft, setTagDraft] = useState("");

  useEffect(() => {
    fetch("/api/admin/categories")
      .then((res) => (res.ok ? res.json() : []))
      .then(setCategoryOptions)
      .catch(() => setCategoryOptions([]));
    fetch("/api/admin/tags")
      .then((res) => (res.ok ? res.json() : []))
      .then(setTagOptions)
      .catch(() => setTagOptions([]));
  }, []);

  const set = <K extends keyof PostValues>(key: K, value: PostValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const toggleCategory = (id: string) => {
    set(
      "categoryIds",
      values.categoryIds.includes(id)
        ? values.categoryIds.filter((c) => c !== id)
        : [...values.categoryIds, id],
    );
  };

  const addCategory = async () => {
    const name = newCategory.trim();
    const slug = slugify(name);
    if (!name || !slug || categoryBusy) return;
    setCategoryBusy(true);
    setCategoryError("");
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(t(data?.message || "Gagal menambahkan kategori."));
      setCategoryOptions((list) => [...list, { ...data, parentId: data.parentId ?? null }]);
      set("categoryIds", [...values.categoryIds, data.id]);
      setNewCategory("");
      setAddingCategory(false);
    } catch (err) {
      setCategoryError(err instanceof Error ? err.message : t("Gagal menambahkan kategori."));
    } finally {
      setCategoryBusy(false);
    }
  };

  /** Adds every comma-separated name in `raw` that isn't already on the post. */
  const addTags = (raw: string) => {
    const names = raw
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
    const next = [...values.tags];
    for (const name of names) {
      if (!next.some((tag) => tag.toLowerCase() === name.toLowerCase())) next.push(name);
    }
    if (next.length !== values.tags.length) set("tags", next);
    setTagDraft("");
  };

  const handleTitleChange = (title: string) => {
    set("title", title);
    if (!slugTouched) set("slug", slugify(title));
  };

  // An explicit save is kept as its own entry in the version history; the
  // autosave is not given a label and folds into the current editing session.
  const versionLabelFor = (status: Status) =>
    status === "published"
      ? msg("Diterbitkan")
      : status === "scheduled"
        ? msg("Dijadwalkan")
        : msg("Draft disimpan");

  const save = async (status: Status, manual = false): Promise<boolean> => {
    setError("");
    const payload = buildPayload({ ...values, status }, manual ? versionLabelFor(status) : undefined);
    try {
      const url = originalSlug
        ? `/api/admin/posts/${encodeURIComponent(originalSlug)}`
        : "/api/admin/posts";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Failed to save"));
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save"));
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await save(values.status, true);
    setSubmitting(false);
    if (ok) {
      clearLocalDraft();
      router.push("/admin-ifa/posts");
      router.refresh();
    }
  };

  const handleQuickAction = async (status: Status) => {
    setValues((v) => ({ ...v, status }));
    setSubmitting(true);
    const ok = await save(status, true);
    setSubmitting(false);
    if (ok) {
      clearLocalDraft();
      router.push("/admin-ifa/posts");
      router.refresh();
    }
  };

  const handleDelete = async () => {
    if (!originalSlug) return;
    if (
      !window.confirm(
        t('Delete "{v}"? This cannot be undone.', { v: values.title || originalSlug }),
      )
    )
      return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/posts/${encodeURIComponent(originalSlug)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(t("Failed to delete"));
      router.push("/admin-ifa/posts");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to delete"));
      setDeleting(false);
    }
  };

  // Autosave: only once the post already exists (has a slug), and skip the
  // very first render so loading `initial` doesn't trigger a spurious save.
  const skipNextAutosave = useRef(true);
  useEffect(() => {
    if (!isEdit) return;
    if (skipNextAutosave.current) {
      skipNextAutosave.current = false;
      return;
    }
    setAutosaveState("saving");
    const timer = setTimeout(async () => {
      const ok = await save(values.status);
      setAutosaveState(ok ? "saved" : "idle");
      if (ok) setSavedAt(new Date());
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, isEdit]);

  // New post: keep a copy of what has been typed in this browser, and offer it
  // back after an accidental reload or closed tab.
  const LOCAL_DRAFT_KEY = "post-editor-new-draft";
  useEffect(() => {
    if (isEdit) return;
    try {
      const raw = window.localStorage.getItem(LOCAL_DRAFT_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as PostValues;
      if (saved?.title || saved?.content) setLocalDraft(saved);
    } catch {
      /* storage unavailable or unreadable: just start empty */
    }
  }, [isEdit]);
  const skipNextLocalSave = useRef(true);
  useEffect(() => {
    if (isEdit) return;
    if (skipNextLocalSave.current) {
      skipNextLocalSave.current = false;
      return;
    }
    if (!values.title && !values.content) return;
    const timer = setTimeout(() => {
      try {
        window.localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(values));
        setSavedAt(new Date());
        setAutosaveState("saved");
      } catch {
        /* storage full or blocked: the post is simply not backed up locally */
      }
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [values, isEdit]);
  const clearLocalDraft = () => {
    try {
      window.localStorage.removeItem(LOCAL_DRAFT_KEY);
    } catch {
      /* ignore */
    }
  };

  const formatTime = (date: Date) =>
    new Intl.DateTimeFormat(intlTag(locale), {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(date);
  const lastEdited = (() => {
    const when = savedAt ?? (initial?.updatedAt ? new Date(initial.updatedAt) : null);
    if (!when) return undefined;
    return new Intl.DateTimeFormat(intlTag(locale), {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(when);
  })();

  // A static env var (same on server and client) rather than
  // window.location.origin, which would differ between the server-rendered
  // and hydrated markup and trip a hydration mismatch.
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001";
  const previewUrl = `${siteUrl}/blogs/${values.slug || "..."}`;
  const slugPrefix = `${siteUrl.replace(/^https?:\/\//, "")}/blogs/`;
  const slugOk = values.slug.length > 0 && values.slug.length <= 80;
  const titleLen = values.title.length;
  const counterClass = (n: number, max: number) =>
    `text-xs font-medium tabular-nums ${n > max ? "text-error-500" : "text-brand-500"}`;

  const menuItem =
    "flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-gray-700 outline-hidden hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5";

  return (
    <div className="flex flex-col gap-5">
      {/* Top bar: where we are, whether it is saved, and the actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="breadcrumb" className="flex items-center gap-2 text-sm">
          <Link href="/admin-ifa" aria-label={t("Dashboard")} className="text-gray-400 hover:text-gray-600">
            <Home className="h-4 w-4" />
          </Link>
          <span className="text-gray-300">/</span>
          <Link href="/admin-ifa/posts" className="text-gray-500 hover:text-brand-500">
            {t("Artikel")}
          </Link>
          <span className="text-gray-300">/</span>
          <span className="font-semibold text-gray-800 dark:text-white/90">{heading}</span>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400"
            aria-live="polite"
          >
            {autosaveState === "saving" ? (
              t("Menyimpan…")
            ) : savedAt ? (
              <>
                <Check className="h-3.5 w-3.5 text-success-500" aria-hidden />
                {isEdit
                  ? t("Disimpan otomatis {time}", { time: formatTime(savedAt) })
                  : t("Draf tersimpan di browser {time}", { time: formatTime(savedAt) })}
              </>
            ) : null}
          </span>
          {isEdit && (
            <Button type="button" size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
              <History className="h-4 w-4" aria-hidden />
              {t("Riwayat Versi")}
              {revisionCount > 0 ? ` (${revisionCount})` : ""}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={submitting}
            onClick={() => handleQuickAction("draft")}
          >
            <Save className="h-4 w-4" aria-hidden />
            {t("Simpan Draft")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setPreviewOpen((v) => !v)}
          >
            {previewOpen ? t("Tutup Preview") : t("Preview")}
          </Button>
          <div className="flex">
            <Button
              type="button"
              size="sm"
              loading={submitting}
              onClick={() => handleQuickAction("published")}
              className="rounded-r-none"
            >
              <Send className="h-4 w-4" aria-hidden />
              {t("Terbitkan")}
            </Button>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label={t("Opsi penerbitan")}
                  className="flex h-9 items-center rounded-r-lg border-l border-white/30 bg-brand-500 px-2 text-white hover:bg-brand-600"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  className="z-99999 min-w-48 rounded-lg border border-gray-200 bg-white p-1 shadow-lg dark:border-gray-800 dark:bg-gray-900"
                >
                  <DropdownMenu.Item className={menuItem} onSelect={() => handleQuickAction("published")}>
                    <Send className="h-4 w-4" /> {t("Terbitkan sekarang")}
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    className={menuItem}
                    onSelect={() => {
                      set("status", "scheduled");
                      document.getElementById("post-schedule")?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                  >
                    <CalendarDays className="h-4 w-4" /> {t("Jadwalkan publikasi…")}
                  </DropdownMenu.Item>
                  <DropdownMenu.Item className={menuItem} onSelect={() => handleQuickAction("draft")}>
                    <Save className="h-4 w-4" /> {t("Simpan sebagai draft")}
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </div>
      </div>

      {error && <Alert variant="error" title={t("Something went wrong")} message={error} />}

      {localDraft && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200"
        >
          <span>
            {t("Ada draf yang belum disimpan di browser ini: {title}", {
              title: localDraft.title || t("(tanpa judul)"),
            })}
          </span>
          <span className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setValues(localDraft);
                setSlugTouched(true);
                setLocalDraft(null);
              }}
            >
              {t("Pulihkan")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                clearLocalDraft();
                setLocalDraft(null);
              }}
            >
              {t("Buang")}
            </Button>
          </span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]"
      >
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <Label htmlFor="post-title" className="mb-0">
                  {t("Judul Post")} <span className="text-error-500">*</span>
                </Label>
                <span className={counterClass(titleLen, TITLE_MAX)}>
                  {titleLen} / {TITLE_MAX}
                </span>
              </div>
              <Input
                id="post-title"
                value={values.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder={t("Tulis judul yang jelas dan menarik")}
                required
              />
            </div>
            <div>
              <Label htmlFor="post-slug">
                {t("Slug (URL)")} <span className="text-error-500">*</span>
              </Label>
              <div className="flex overflow-hidden rounded-lg border border-gray-300 focus-within:border-brand-300 focus-within:ring-3 focus-within:ring-brand-500/10 dark:border-gray-700">
                <span className="hidden shrink-0 items-center border-r border-gray-300 bg-gray-50 px-3 text-sm text-gray-500 sm:flex dark:border-gray-700 dark:bg-white/5 dark:text-gray-400">
                  {slugPrefix}
                </span>
                <input
                  id="post-slug"
                  value={values.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", slugify(e.target.value));
                  }}
                  required
                  className="h-11 min-w-0 flex-1 bg-transparent px-3 text-sm text-gray-800 outline-hidden dark:text-white/90"
                />
                {slugOk && (
                  <span className="flex items-center pr-3 text-success-500" aria-hidden>
                    <Check className="h-4 w-4" />
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-gray-400">
                {t("Digunakan pada URL — mengubahnya mengubah tautan yang sudah dipublikasikan.")}
              </p>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <Label htmlFor="post-summary" className="mb-0">
                  {t("Ringkasan Singkat")} <span className="text-error-500">*</span>
                </Label>
                <span className={counterClass(values.summary.length, 300)}>
                  {values.summary.length} / 300
                </span>
              </div>
              <TextArea
                rows={2}
                value={values.summary}
                onChange={(value) => set("summary", value.slice(0, 300))}
              />
            </div>

            {previewOpen ? (
              <div className="flex flex-col gap-3">
                <div className="flex overflow-hidden self-start rounded-lg border border-gray-300 dark:border-gray-700">
                  {(["desktop", "mobile"] as const).map((width) => (
                    <button
                      key={width}
                      type="button"
                      onClick={() => setPreviewWidth(width)}
                      className={`px-3 py-1.5 text-sm ${previewWidth === width ? "bg-gray-100 dark:bg-white/10" : ""}`}
                    >
                      {width === "desktop" ? t("Desktop") : t("Mobile")}
                    </button>
                  ))}
                </div>
                <div
                  className={`mx-auto w-full rounded-lg border border-gray-200 p-4 dark:border-gray-800 ${
                    previewWidth === "mobile" ? "max-w-sm" : ""
                  }`}
                >
                  {values.image && (
                    // eslint-disable-next-line @next/next/no-img-element -- admin-only draft preview
                    <img src={values.image} alt="" className="mb-4 w-full rounded-lg object-cover" />
                  )}
                  <h2 className="mb-2 text-2xl font-bold text-gray-800 dark:text-white/90">
                    {values.title || t("Judul postingan")}
                  </h2>
                  <p className="mb-4 text-gray-500 dark:text-gray-400">{values.summary}</p>
                  <div className="text-sm text-gray-700 dark:text-gray-300">
                    <CustomMDX source={values.content} />
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <Label htmlFor="post-content">{t("Konten Post")}</Label>
                <RichTextEditor
                  id="post-content"
                  value={values.content}
                  onChange={(markdown) => set("content", markdown)}
                  lastEdited={lastEdited}
                />
              </div>
            )}
          </div>
          {belowMain}
        </div>

        <aside className="flex flex-col gap-4">
          <CollapsibleCard title={t("Publikasi")} icon={<CalendarDays className="h-4 w-4" />}>
            <p className="mb-2 text-xs font-medium text-gray-500 dark:text-gray-400">{t("Status")}</p>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {(
                [
                  { value: "draft", label: t("Draft") },
                  { value: "scheduled", label: t("Terjadwal") },
                  { value: "published", label: t("Terbit") },
                ] as const
              ).map((option) => (
                <label key={option.value} className="flex cursor-pointer items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="status"
                    checked={values.status === option.value}
                    onChange={() => set("status", option.value)}
                    className="h-4 w-4 border-gray-300 text-brand-500 focus:ring-brand-500/30 dark:border-gray-700"
                  />
                  {option.label}
                </label>
              ))}
            </div>
            <div id="post-schedule" className="mt-4">
              <p className="mb-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                {t("Jadwalkan Publikasi")}
              </p>
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  value={values.scheduledDate}
                  onChange={(e) => set("scheduledDate", e.target.value)}
                />
                <Input
                  type="time"
                  value={values.scheduledTime}
                  onChange={(e) => set("scheduledTime", e.target.value)}
                />
                <span className="shrink-0 text-xs text-gray-400">{t("(WIB, GMT+7)")}</span>
              </div>
              {values.status !== "scheduled" && (
                <p className="mt-1.5 text-xs text-gray-400">
                  {t('Hanya dipakai kalau status diset ke "Terjadwal".')}
                </p>
              )}
            </div>
          </CollapsibleCard>

          <SeoAnalysisCard
            input={{
              title: values.title,
              seoTitle: values.seoTitle,
              slug: values.slug,
              summary: values.summary,
              metaDescription: values.metaDescription,
              content: values.content,
              tags: values.tags,
              image: values.image,
              referenceUrls: toPayloadReferences(values.references).map((reference) => reference.url),
            }}
          />

          <CollapsibleCard
            title={t("Kategori")}
            icon={<FolderTree className="h-4 w-4" />}
            defaultOpen
          >
            {values.categoryIds.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {values.categoryIds.map((categoryId) => {
                  const category = categoryOptions.find((option) => option.id === categoryId);
                  if (!category) return null;
                  return (
                    <span
                      key={categoryId}
                      className="flex items-center gap-1 rounded-md bg-brand-50 px-2 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
                    >
                      {category.name}
                      <button
                        type="button"
                        onClick={() => toggleCategory(categoryId)}
                        aria-label={t("Hapus kategori {name}", { name: category.name })}
                        className="text-brand-400 hover:text-brand-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
            <div className="mb-2 flex gap-4 border-b border-gray-200 dark:border-gray-800">
              {(
                [
                  { value: "all", label: t("Semua Kategori") },
                  { value: "popular", label: t("Paling Sering Digunakan") },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setCategoryTab(tab.value)}
                  className={`-mb-px border-b-2 px-1 pb-2 text-sm font-medium transition-colors ${
                    categoryTab === tab.value
                      ? "border-brand-500 text-brand-500"
                      : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {categoryOptions.length === 0 ? (
              <p className="text-sm text-gray-400">{t("Belum ada kategori.")}</p>
            ) : (
              <div className="max-h-44 overflow-y-auto rounded-lg border border-gray-200 p-2 dark:border-gray-800">
                <div className="flex flex-col gap-2">
                  {(categoryTab === "all"
                    ? orderCategoriesForDisplay(categoryOptions)
                    : [...categoryOptions]
                        .filter((category) => (category._count?.posts ?? 0) > 0)
                        .sort((a, b) => (b._count?.posts ?? 0) - (a._count?.posts ?? 0))
                        .slice(0, POPULAR_LIMIT)
                        .map((category) => ({ category, depth: 0 }))
                  ).map(({ category, depth }) => (
                    <label
                      key={category.id}
                      style={{ paddingLeft: depth * 16 }}
                      className="flex cursor-pointer items-center gap-2 text-sm text-gray-700 dark:text-gray-400"
                    >
                      <input
                        type="checkbox"
                        checked={values.categoryIds.includes(category.id)}
                        onChange={() => toggleCategory(category.id)}
                        className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/30 dark:border-gray-700 dark:bg-gray-900"
                      />
                      {category.name}
                    </label>
                  ))}
                  {categoryTab === "popular" &&
                    !categoryOptions.some((category) => (category._count?.posts ?? 0) > 0) && (
                      <p className="text-sm text-gray-400">
                        {t("Belum ada kategori yang sering digunakan.")}
                      </p>
                    )}
                </div>
              </div>
            )}
            {addingCategory ? (
              <div className="mt-3 flex gap-2">
                <div className="min-w-0 flex-1">
                  <Input
                    value={newCategory}
                    placeholder={t("Nama kategori baru")}
                    onChange={(e) => setNewCategory(e.target.value)}
                  />
                </div>
                <Button type="button" size="sm" variant="outline" loading={categoryBusy} onClick={addCategory}>
                  {t("Tambah")}
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAddingCategory(true)}
                className="mt-3 text-sm font-medium text-brand-500 hover:text-brand-600"
              >
                {t("+ Tambah Kategori")}
              </button>
            )}
            {categoryError && <p className="mt-2 text-xs text-error-500">{categoryError}</p>}
          </CollapsibleCard>

          <CollapsibleCard title={t("Tag")} icon={<Tags className="h-4 w-4" />}>
            {values.tags.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {values.tags.map((tag, index) => (
                  <span
                    key={tag}
                    className="flex items-center gap-1 rounded-md bg-brand-50 px-2 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
                    title={index === 0 ? t("Tag pertama dipakai sebagai keyword utama di analisis SEO") : undefined}
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() =>
                        set(
                          "tags",
                          values.tags.filter((name) => name !== tag),
                        )
                      }
                      aria-label={t("Hapus tag {tag}", { tag })}
                      className="text-brand-400 hover:text-brand-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  value={tagDraft}
                  placeholder={t("Tambah tag, lalu tekan Enter...")}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTags(tagDraft);
                    }
                  }}
                />
              </div>
              <Button type="button" size="sm" variant="outline" onClick={() => addTags(tagDraft)}>
                {t("Tambah")}
              </Button>
            </div>
            <p className="mt-1.5 text-xs text-gray-400">
              {t("Pisahkan tag dengan koma. Tag pertama menjadi keyword utama.")}
            </p>
            {tagOptions.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                  {t("Pilih dari tag yang sering digunakan")}
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-2 rounded-lg bg-brand-50/60 p-3 dark:bg-brand-500/10">
                  {[...tagOptions]
                    .sort((a, b) => (b._count?.posts ?? 0) - (a._count?.posts ?? 0))
                    .slice(0, 12)
                    .filter(
                      (tag) =>
                        !values.tags.some((name) => name.toLowerCase() === tag.name.toLowerCase()),
                    )
                    .map((tag) => (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => addTags(tag.name)}
                        className="text-sm text-brand-600 underline underline-offset-2 hover:text-brand-700 dark:text-brand-400"
                      >
                        {tag.name}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </CollapsibleCard>

          <CollapsibleCard title={t("Gambar Utama (Featured Image)")} icon={<ImageIcon className="h-4 w-4" />}>
            <ImageUploadField
              id="post-image"
              label=""
              value={values.image}
              onChange={(url) => set("image", url)}
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMediaPickerOpen(true)}
                className="text-sm font-medium text-brand-500 hover:text-brand-600"
              >
                {t("Pilih dari Media")}
              </button>
              {values.image && (
                <button
                  type="button"
                  onClick={() => set("image", "")}
                  className="flex items-center gap-1 text-sm font-medium text-error-500 hover:text-error-600"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden /> {t("Hapus gambar")}
                </button>
              )}
            </div>
          </CollapsibleCard>

          <ReferencesCard
            value={values.references}
            onChange={(next) => set("references", next)}
          />

          <RelatedPostsCard
            currentSlug={values.slug}
            value={values.relatedSlugs}
            onChange={(next) => set("relatedSlugs", next)}
            initialTitles={Object.fromEntries(
              (initial?.related ?? []).map((item) => [item.slug, item.title]),
            )}
          />

          <CollapsibleCard
            title={t("Pengaturan Lanjutan")}
            icon={<Settings2 className="h-4 w-4" />}
            defaultOpen={false}
          >
            <div className="flex flex-col gap-4">
              <div>
                <Label htmlFor="post-seo-title">{t("SEO Title")}</Label>
                <Input
                  id="post-seo-title"
                  value={values.seoTitle}
                  onChange={(e) => set("seoTitle", e.target.value.slice(0, 60))}
                  placeholder={values.title}
                />
              </div>
              <div>
                <Label htmlFor="post-meta-description">{t("Meta Description")}</Label>
                <TextArea
                  rows={3}
                  value={values.metaDescription}
                  onChange={(value) => set("metaDescription", value.slice(0, 160))}
                  hint={`${values.metaDescription.length}/160`}
                />
              </div>
              <GoogleSerpPreview
                title={values.seoTitle || values.title}
                url={previewUrl}
                description={values.metaDescription || values.summary}
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {t("Izinkan komentar di post ini")}
                </span>
                <Switch
                  label=""
                  defaultChecked={values.commentsEnabled}
                  onChange={(checked) => set("commentsEnabled", checked)}
                />
              </div>
              <div>
                <p className="mb-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">
                  {t("Penulis")}
                </p>
                {/* The API has a single author, so this is a fixed choice. */}
                <select
                  disabled
                  aria-label={t("Penulis")}
                  className="h-11 w-full appearance-none rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 disabled:opacity-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                >
                  <option>{t("Ilham Firman Ashari")}</option>
                </select>
              </div>
              {isEdit && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={handleDelete}
                  loading={deleting}
                >
                  <Trash2 className="h-4 w-4" aria-hidden /> {t("Delete")}
                </Button>
              )}
            </div>
          </CollapsibleCard>

          <div className="flex gap-2 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
            <Button type="submit" size="sm" loading={submitting} className="flex-1">
              <FileText className="h-4 w-4" aria-hidden />
              {isEdit ? t("Save changes") : t("Create")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.push("/admin-ifa/posts")}
            >
              {t("Cancel")}
            </Button>
          </div>
        </aside>
      </form>

      {isEdit && originalSlug && (
        <VersionHistoryDrawer
          slug={originalSlug}
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          onRestored={(post) => {
            setValues((v) => ({
              ...v,
              title: post.title,
              summary: post.summary,
              content: post.content,
              image: post.image ?? "",
            }));
            setRevisionCount((n) => n + 2);
            setSavedAt(new Date());
          }}
        />
      )}

      <MediaPickerModal
        open={mediaPickerOpen}
        onOpenChange={setMediaPickerOpen}
        onSelect={(url) => set("image", url)}
      />
    </div>
  );
}
