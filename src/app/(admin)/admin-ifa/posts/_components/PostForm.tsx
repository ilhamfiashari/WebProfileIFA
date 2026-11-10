"use client";

import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";

import ImageUploadField from "@/components/form/ImageUploadField";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import { CustomMDX } from "@/components/mdx";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import GoogleSerpPreview from "../../_shared/GoogleSerpPreview";
import MediaPickerModal from "../../_shared/MediaPickerModal";
import { RichTextEditor } from "../../_shared/RichTextEditor";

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
  };
}

function buildPayload(values: PostValues): Record<string, unknown> {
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

  const save = async (status: Status): Promise<boolean> => {
    setError("");
    const payload = buildPayload({ ...values, status });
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
    const ok = await save(values.status);
    setSubmitting(false);
    if (ok) {
      router.push("/admin-ifa/posts");
      router.refresh();
    }
  };

  const handleQuickAction = async (status: Status) => {
    setValues((v) => ({ ...v, status }));
    setSubmitting(true);
    const ok = await save(status);
    setSubmitting(false);
    if (ok) {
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
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, isEdit]);

  // A static env var (same on server and client) rather than
  // window.location.origin, which would differ between the server-rendered
  // and hydrated markup and trip a hydration mismatch.
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001";
  const previewUrl = `${siteUrl}/blogs/${values.slug || "..."}`;

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{heading}</>} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {isEdit && (
            <span className="text-xs font-medium text-gray-400">
              {autosaveState === "saving"
                ? t("Menyimpan…")
                : autosaveState === "saved"
                  ? t("Tersimpan otomatis ✓")
                  : ""}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-gray-300 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setPreviewWidth("desktop")}
              className={`px-3 py-1.5 text-sm ${previewWidth === "desktop" ? "bg-gray-100 dark:bg-white/10" : ""}`}
            >
              {t("Desktop")}
            </button>
            <button
              type="button"
              onClick={() => setPreviewWidth("mobile")}
              className={`px-3 py-1.5 text-sm ${previewWidth === "mobile" ? "bg-gray-100 dark:bg-white/10" : ""}`}
            >
              {t("Mobile")}
            </button>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setPreviewOpen((v) => !v)}
          >
            {previewOpen ? t("Tutup Preview") : t("Preview")}
          </Button>
          <Button
            type="button"
            size="sm"
            loading={submitting}
            onClick={() => handleQuickAction("published")}
          >
            {t("Publish")}
          </Button>
        </div>
      </div>

      {error && <Alert variant="error" title={t("Something went wrong")} message={error} />}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]"
      >
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
            <div>
              <Label htmlFor="post-title">{t("Judul Post")}</Label>
              <Input
                id="post-title"
                value={values.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="post-slug">{t("Slug")}</Label>
              <Input
                id="post-slug"
                value={values.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", slugify(e.target.value));
                }}
                hint={t(
                  "Digunakan pada URL — mengubahnya mengubah tautan yang sudah dipublikasikan.",
                )}
                required
              />
            </div>
            <div>
              <Label htmlFor="post-summary">{t("Ringkasan Singkat")}</Label>
              <TextArea
                rows={2}
                value={values.summary}
                onChange={(value) => set("summary", value.slice(0, 300))}
                hint={`${values.summary.length}/300`}
              />
            </div>

            {previewOpen ? (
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
            ) : (
              <>
                <div>
                  <ImageUploadField
                    id="post-image"
                    label={t("Featured Image")}
                    value={values.image}
                    onChange={(url) => set("image", url)}
                  />
                  <button
                    type="button"
                    onClick={() => setMediaPickerOpen(true)}
                    className="mt-2 text-sm font-medium text-brand-500 hover:text-brand-600"
                  >
                    {t("Pilih dari Media")}
                  </button>
                </div>

                <div>
                  <Label htmlFor="post-content">{t("Konten Post")}</Label>
                  <RichTextEditor
                    id="post-content"
                    value={values.content}
                    onChange={(markdown) => set("content", markdown)}
                  />
                </div>
              </>
            )}

            <div className="flex items-center justify-between gap-3">
              <div className="flex gap-3">
                <Button type="submit" size="sm" loading={submitting}>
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
              {isEdit && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={handleDelete}
                  loading={deleting}
                >
                  {t("Delete")}
                </Button>
              )}
            </div>
          </div>
          {belowMain}
        </div>

        <div className="flex flex-col gap-5">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Status Publikasi")}
            </h3>
            <div className="flex flex-col gap-3">
              {(
                [
                  {
                    value: "draft",
                    label: t("Draft"),
                    hint: t("Disimpan sebagai draft dan belum dipublikasikan."),
                  },
                  {
                    value: "scheduled",
                    label: t("Scheduled"),
                    hint: t("Jadwalkan waktu publikasi."),
                  },
                  {
                    value: "published",
                    label: t("Published"),
                    hint: t("Langsung dipublikasikan."),
                  },
                ] as const
              ).map((option) => (
                <label key={option.value} className="flex cursor-pointer items-start gap-2">
                  <input
                    type="radio"
                    name="status"
                    checked={values.status === option.value}
                    onChange={() => set("status", option.value)}
                    className="mt-0.5 h-4 w-4 border-gray-300 text-brand-500 focus:ring-brand-500/30 dark:border-gray-700"
                  />
                  <span>
                    <span className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      {t(option.label)}
                    </span>
                    <span className="block text-xs text-gray-400">{option.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Komentar")}
            </h3>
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
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Kategori")}
            </h3>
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
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  loading={categoryBusy}
                  onClick={addCategory}
                >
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
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Tag")}
            </h3>
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  value={tagDraft}
                  placeholder={t("Tambahkan tag baru")}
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
            <p className="mt-1.5 text-xs text-gray-400">{t("Pisahkan tag dengan koma.")}</p>
            {values.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {values.tags.map((tag) => (
                  <span
                    key={tag}
                    className="flex items-center gap-1 rounded-md bg-brand-50 px-2 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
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
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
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
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Tanggal Publikasi")}
            </h3>
            <div className="flex gap-2">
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
            </div>
            {values.status !== "scheduled" && (
              <p className="mt-1.5 text-xs text-gray-400">
                {t('Hanya dipakai kalau status di atas diset ke "Scheduled".')}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Penulis")}
            </h3>
            {/* The API has a single author, so this is a fixed choice. */}
            <select
              disabled
              aria-label={t("Penulis")}
              className="h-11 w-full appearance-none rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 disabled:opacity-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            >
              <option>{t("Ilham Firman Ashari")}</option>
            </select>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("SEO Settings")}
            </h3>
            <div className="flex flex-col gap-3">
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
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Aksi Cepat")}
            </h3>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full"
              loading={submitting}
              onClick={() => handleQuickAction("draft")}
            >
              {t("Save Draft")}
            </Button>
          </div>
        </div>
      </form>

      <MediaPickerModal
        open={mediaPickerOpen}
        onOpenChange={setMediaPickerOpen}
        onSelect={(url) => set("image", url)}
      />
    </div>
  );
}
