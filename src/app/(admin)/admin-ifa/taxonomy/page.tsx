"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { Dropdown } from "@/components/ui/dropdown/Dropdown";
import { DropdownItem } from "@/components/ui/dropdown/DropdownItem";
import { useLocale, useT } from "@/i18n/client";
import { type Locale, intlTag } from "@/i18n/config";
import { msg } from "@/i18n/translate";
import { PencilIcon, TrashBinIcon } from "@/icons";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Combine,
  FileText,
  Lightbulb,
  Link2,
  MoreVertical,
  Search,
  Sparkles,
  Tag as TagIcon,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { TranslationPicker } from "../_shared/TranslationPicker";

type CategoryEntry = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  _count: { posts: number };
};

type TagEntry = {
  id: string;
  name: string;
  slug: string;
  _count: { posts: number };
  lastUsedAt: string | null;
};

const SUGGESTED_TAGS = [
  "Security",
  "Jaringan",
  "Riset",
  "Akademik",
  "Mobile",
  msg("Artificial Intelligence"),
  "Database",
  msg("Cloud Computing"),
  "Linux",
];

function formatShortDate(locale: Locale, value: string) {
  return new Date(value).toLocaleDateString(intlTag(locale), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const EMPTY_CATEGORY_FORM = { name: "", slug: "", parentId: "", description: "" };

export default function TaxonomyPage() {
  const t = useT();
  const locale = useLocale();
  const [categories, setCategories] = useState<CategoryEntry[]>([]);
  const [tags, setTags] = useState<TagEntry[]>([]);
  const [postsWithoutTags, setPostsWithoutTags] = useState(0);
  const [totalPosts, setTotalPosts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [categorySearch, setCategorySearch] = useState("");

  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY_FORM);
  const [categorySlugTouched, setCategorySlugTouched] = useState(false);
  const [categorySubmitting, setCategorySubmitting] = useState(false);

  const [tagDraft, setTagDraft] = useState("");
  const [tagSubmitting, setTagSubmitting] = useState(false);
  const [tagChipFilter, setTagChipFilter] = useState<"Semua Tag" | "Populer" | "Belum Dipakai">(
    "Semua Tag",
  );

  const [tagListSearch, setTagListSearch] = useState("");
  const [tagListSort, setTagListSort] = useState<"Terbanyak" | "Terbaru" | "A-Z">("Terbanyak");
  const [showAllTags, setShowAllTags] = useState(false);
  const [openTagMenuId, setOpenTagMenuId] = useState<string | null>(null);

  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeBusy, setMergeBusy] = useState(false);
  const [cleanupBusy, setCleanupBusy] = useState(false);

  const [previewOpen, setPreviewOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [categoriesRes, tagsRes, statsRes] = await Promise.all([
        fetch("/api/admin/categories"),
        fetch("/api/admin/tags"),
        fetch("/api/admin/posts/stats"),
      ]);
      if (!categoriesRes.ok || !tagsRes.ok || !statsRes.ok) throw new Error();
      setCategories(await categoriesRes.json());
      setTags(await tagsRes.json());
      const stats = await statsRes.json();
      setPostsWithoutTags(stats.postsWithoutTags ?? 0);
      setTotalPosts(stats.totalPosts ?? 0);
    } catch {
      setError(t("Gagal memuat data kategori/tag."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const categoryTree = useMemo(() => {
    const byParent = new Map<string | null, CategoryEntry[]>();
    for (const category of categories) {
      const key = category.parentId;
      byParent.set(key, [...(byParent.get(key) ?? []), category]);
    }
    const sortByName = (list: CategoryEntry[]) =>
      [...list].sort((a, b) => a.name.localeCompare(b.name, "id"));

    const rows: { category: CategoryEntry; depth: number }[] = [];
    const visit = (parentId: string | null, depth: number) => {
      for (const category of sortByName(byParent.get(parentId) ?? [])) {
        rows.push({ category, depth });
        visit(category.id, depth + 1);
      }
    };
    visit(null, 0);
    return rows;
  }, [categories]);

  const visibleCategoryRows = useMemo(() => {
    const query = categorySearch.trim().toLowerCase();
    if (!query) return categoryTree;
    return categoryTree.filter((row) => row.category.name.toLowerCase().includes(query));
  }, [categoryTree, categorySearch]);

  const descendantIds = (categoryId: string): Set<string> => {
    const ids = new Set<string>();
    const visit = (id: string) => {
      for (const child of categories.filter((c) => c.parentId === id)) {
        ids.add(child.id);
        visit(child.id);
      }
    };
    visit(categoryId);
    return ids;
  };

  const parentOptions = editingCategoryId
    ? categories.filter(
        (c) => c.id !== editingCategoryId && !descendantIds(editingCategoryId).has(c.id),
      )
    : categories;

  const resetCategoryForm = () => {
    setEditingCategoryId(null);
    setCategoryForm(EMPTY_CATEGORY_FORM);
    setCategorySlugTouched(false);
  };

  const startEditCategory = (category: CategoryEntry) => {
    setEditingCategoryId(category.id);
    setCategoryForm({
      name: category.name,
      slug: category.slug,
      parentId: category.parentId ?? "",
      description: category.description ?? "",
    });
    setCategorySlugTouched(true);
  };

  const handleCategoryNameChange = (name: string) => {
    setCategoryForm((f) => ({ ...f, name, slug: categorySlugTouched ? f.slug : slugify(name) }));
  };

  const submitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCategorySubmitting(true);
    setError("");
    try {
      const payload = {
        name: categoryForm.name,
        slug: categoryForm.slug,
        parentId: categoryForm.parentId || null,
        description: categoryForm.description || undefined,
      };
      const url = editingCategoryId
        ? `/api/admin/categories/${encodeURIComponent(editingCategoryId)}`
        : "/api/admin/categories";
      const res = await fetch(url, {
        method: editingCategoryId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menyimpan kategori"));
      }
      resetCategoryForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Gagal menyimpan kategori"));
    } finally {
      setCategorySubmitting(false);
    }
  };

  const deleteCategory = async (category: CategoryEntry) => {
    if (
      !window.confirm(
        t('Hapus kategori "{name}"? Sub-kategori akan naik jadi kategori utama.', {
          name: category.name,
        }),
      )
    )
      return;
    try {
      const res = await fetch(`/api/admin/categories/${encodeURIComponent(category.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      if (editingCategoryId === category.id) resetCategoryForm();
      await load();
    } catch {
      window.alert(t("Gagal menghapus kategori."));
    }
  };

  const createTag = async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setTagSubmitting(true);
    try {
      const res = await fetch("/api/admin/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, slug: slugify(trimmed) }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Gagal menambah tag"));
      }
      setTagDraft("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Gagal menambah tag"));
    } finally {
      setTagSubmitting(false);
    }
  };

  const deleteTag = async (tag: TagEntry) => {
    if (!window.confirm(t('Hapus tag "{name}"?', { name: tag.name }))) return;
    try {
      const res = await fetch(`/api/admin/tags/${encodeURIComponent(tag.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      await load();
    } catch {
      window.alert(t("Gagal menghapus tag."));
    }
  };

  const renameTag = async (tag: TagEntry) => {
    const name = window.prompt(t("Nama baru untuk tag ini:"), tag.name);
    if (!name || !name.trim() || name.trim() === tag.name) return;
    try {
      const res = await fetch(`/api/admin/tags/${encodeURIComponent(tag.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), slug: slugify(name.trim()) }),
      });
      if (!res.ok) throw new Error();
      await load();
    } catch {
      window.alert(t("Gagal mengganti nama tag."));
    }
  };

  const existingTagNames = new Set(tags.map((t) => t.name.toLowerCase()));
  const suggestions = SUGGESTED_TAGS.filter((s) => !existingTagNames.has(s.toLowerCase()));

  const chipFilteredTags = useMemo(() => {
    if (tagChipFilter === "Populer")
      return [...tags].sort((a, b) => b._count.posts - a._count.posts).slice(0, 8);
    if (tagChipFilter === "Belum Dipakai") return tags.filter((t) => t._count.posts === 0);
    return tags;
  }, [tags, tagChipFilter]);

  const unusedTags = useMemo(() => tags.filter((t) => t._count.posts === 0), [tags]);

  const duplicateGroups = useMemo(() => {
    const byNormalized = new Map<string, TagEntry[]>();
    for (const tag of tags) {
      const key = tag.name.trim().toLowerCase();
      byNormalized.set(key, [...(byNormalized.get(key) ?? []), tag]);
    }
    return [...byNormalized.values()].filter((group) => group.length > 1);
  }, [tags]);

  const topTag = useMemo(
    () => [...tags].sort((a, b) => b._count.posts - a._count.posts)[0] ?? null,
    [tags],
  );

  const tagListRows = useMemo(() => {
    const query = tagListSearch.trim().toLowerCase();
    let list = tags.filter((t) => !query || t.name.toLowerCase().includes(query));
    list = [...list].sort((a, b) => {
      if (tagListSort === "Terbanyak") return b._count.posts - a._count.posts;
      if (tagListSort === "A-Z") return a.name.localeCompare(b.name, "id");
      return (b.lastUsedAt ?? "").localeCompare(a.lastUsedAt ?? "");
    });
    return list;
  }, [tags, tagListSearch, tagListSort]);

  const visibleTagListRows = showAllTags ? tagListRows : tagListRows.slice(0, 6);

  const mergeGroup = async (group: TagEntry[], targetId: string) => {
    setMergeBusy(true);
    try {
      const res = await fetch("/api/admin/tags/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetId,
          sourceIds: group.filter((t) => t.id !== targetId).map((t) => t.id),
        }),
      });
      if (!res.ok) throw new Error();
      await load();
    } catch {
      window.alert(t("Gagal menggabungkan tag."));
    } finally {
      setMergeBusy(false);
    }
  };

  const cleanupUnused = async () => {
    if (unusedTags.length === 0) return;
    if (
      !window.confirm(
        t("Hapus {length} tag yang belum dipakai post manapun?", { length: unusedTags.length }),
      )
    )
      return;
    setCleanupBusy(true);
    try {
      await Promise.all(
        unusedTags.map((tag) =>
          fetch(`/api/admin/tags/${encodeURIComponent(tag.id)}`, { method: "DELETE" }),
        ),
      );
      await load();
    } catch {
      window.alert(t("Gagal membersihkan tag yang tidak terpakai."));
    } finally {
      setCleanupBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-gray-400">{t("Posts / Taxonomy")}</p>
          <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
            {t("Kategori & Tag")}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => setPreviewOpen(true)}>
            {t("Preview Struktur")}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              resetCategoryForm();
              document.getElementById("category-name")?.focus();
            }}
          >
            {t("Tambah Kategori")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => document.getElementById("tag-draft-input")?.focus()}
          >
            {t("Tambah Tag")}
          </Button>
        </div>
      </div>

      {error && <Alert variant="error" title={t("Something went wrong")} message={error} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/10">
            <TagIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">{t("Total Kategori")}</p>
            <p className="text-xl font-bold text-gray-800 dark:text-white/90">
              {categories.length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/10">
            <TagIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">{t("Total Tag")}</p>
            <p className="text-xl font-bold text-gray-800 dark:text-white/90">{tags.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-warning-50 text-warning-500 dark:bg-warning-500/10">
            <TagIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">{t("Post Tanpa Tag")}</p>
            <p className="text-xl font-bold text-gray-800 dark:text-white/90">{postsWithoutTags}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/10">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">{t("Total Post")}</p>
            <p className="text-xl font-bold text-gray-800 dark:text-white/90">{totalPosts}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_420px]">
        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Manajemen Kategori")}
            </h3>
            <Input
              placeholder={t("Cari kategori...")}
              value={categorySearch}
              onChange={(e) => setCategorySearch(e.target.value)}
              className="mb-4"
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
                    <th className="py-2 pr-3 font-medium">{t("Nama")}</th>
                    <th className="py-2 pr-3 font-medium">{t("Slug")}</th>
                    <th className="py-2 pr-3 font-medium">{t("Posts")}</th>
                    <th className="py-2 pr-3 font-medium">{t("Aksi")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {!loading && visibleCategoryRows.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-gray-400">
                        {t("Belum ada kategori.")}
                      </td>
                    </tr>
                  )}
                  {visibleCategoryRows.map(({ category, depth }) => (
                    <tr key={category.id}>
                      <td className="py-2 pr-3 font-medium text-gray-800 dark:text-white/90">
                        <span style={{ paddingLeft: depth * 20 }}>{category.name}</span>
                      </td>
                      <td className="py-2 pr-3 text-gray-500 dark:text-gray-400">
                        {category.slug}
                      </td>
                      <td className="py-2 pr-3 text-gray-500 dark:text-gray-400">
                        {category._count.posts}
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditCategory(category)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/5"
                            title={t("Edit")}
                          >
                            <PencilIcon className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCategory(category)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-500 dark:text-gray-400 dark:hover:bg-error-500/10"
                            title={t("Delete")}
                          >
                            <TrashBinIcon className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form
            onSubmit={submitCategory}
            className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3"
          >
            <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
              {editingCategoryId ? t("Edit Kategori") : t("Tambah / Edit Kategori")}
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="category-name">{t("Nama Kategori")}</Label>
                <Input
                  id="category-name"
                  value={categoryForm.name}
                  onChange={(e) => handleCategoryNameChange(e.target.value)}
                  placeholder={t("Masukkan nama kategori...")}
                  required
                />
              </div>
              <div>
                <Label htmlFor="category-slug">{t("Slug")}</Label>
                <Input
                  id="category-slug"
                  value={categoryForm.slug}
                  onChange={(e) => {
                    setCategorySlugTouched(true);
                    setCategoryForm((f) => ({ ...f, slug: slugify(e.target.value) }));
                  }}
                  placeholder={t("contoh: nama-kategori")}
                  hint={t("Gunakan huruf kecil, angka, dan tanda - (strip).")}
                  required
                />
              </div>
              <div>
                <Label htmlFor="category-parent">{t("Parent Category")}</Label>
                <select
                  id="category-parent"
                  value={categoryForm.parentId}
                  onChange={(e) => setCategoryForm((f) => ({ ...f, parentId: e.target.value }))}
                  className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                >
                  <option value="">{t("Tanpa Parent (Kategori Utama)")}</option>
                  {parentOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="category-description">{t("Deskripsi Singkat")}</Label>
                <TextArea
                  rows={2}
                  value={categoryForm.description}
                  onChange={(value) =>
                    setCategoryForm((f) => ({ ...f, description: value.slice(0, 300) }))
                  }
                  hint={`${categoryForm.description.length}/300`}
                />
              </div>
            </div>
            <div className="flex gap-3">
              <Button type="submit" size="sm" loading={categorySubmitting}>
                {t("Simpan Kategori")}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={resetCategoryForm}>
                {t("Reset")}
              </Button>
            </div>
          </form>
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Manajemen Tag")}
            </h3>
            <div className="mb-3 flex overflow-hidden rounded-lg border border-gray-200 dark:border-gray-800">
              {(["Semua Tag", "Populer", "Belum Dipakai"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setTagChipFilter(tab)}
                  className={`flex-1 px-3 py-1.5 text-xs font-medium ${
                    tagChipFilter === tab
                      ? "bg-gray-100 text-gray-800 dark:bg-white/10 dark:text-white/90"
                      : "text-gray-500 dark:text-gray-400"
                  }`}
                >
                  {tab === "Semua Tag"
                    ? t("Semua Tag ({length})", { length: tags.length })
                    : tab === "Belum Dipakai"
                      ? t("Belum Dipakai ({length})", { length: unusedTags.length })
                      : t(tab)}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createTag(tagDraft);
              }}
              className="mb-3"
            >
              <Input
                id="tag-draft-input"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                placeholder={t("Tambahkan tag lalu tekan Enter")}
                disabled={tagSubmitting}
              />
            </form>
            <p className="mb-2 text-xs font-medium text-gray-500 dark:text-gray-400">
              {t("Tag saat ini")}
            </p>
            <div className="flex flex-wrap gap-2">
              {chipFilteredTags.length === 0 && (
                <p className="text-sm text-gray-400">{t("Tidak ada tag di kategori ini.")}</p>
              )}
              {chipFilteredTags.map((tag) => (
                <span
                  key={tag.id}
                  className="flex items-center gap-1 rounded-md bg-brand-50 px-2 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
                >
                  {tag.name}
                  <button
                    type="button"
                    onClick={() => deleteTag(tag)}
                    aria-label={t("Hapus tag {name}", { name: tag.name })}
                    className="text-brand-400 hover:text-brand-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>

            {suggestions.length > 0 && (
              <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">
                  <Lightbulb className="h-3.5 w-3.5 text-warning-500" />
                  {t("Rekomendasi Tag")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => createTag(name)}
                      disabled={tagSubmitting}
                      className="rounded-md border border-gray-200 px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
                    >
                      + {name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
            <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
              {t("Daftar Tag")}
            </h3>
            <div className="mb-3 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  value={tagListSearch}
                  onChange={(e) => setTagListSearch(e.target.value)}
                  placeholder={t("Cari tag...")}
                  className="h-10 w-full rounded-lg border border-gray-300 bg-transparent pl-9 pr-3 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                />
              </div>
              <select
                value={tagListSort}
                onChange={(e) => setTagListSort(e.target.value as typeof tagListSort)}
                className="h-10 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="Terbanyak">{t("Urutkan: Terbanyak")}</option>
                <option value="Terbaru">{t("Urutkan: Terbaru Dipakai")}</option>
                <option value="A-Z">{t("Urutkan: A-Z")}</option>
              </select>
            </div>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
                  <th className="py-2 font-medium">{t("Tag")}</th>
                  <th className="py-2 font-medium">{t("Posts")}</th>
                  <th className="py-2 font-medium">{t("Terakhir Digunakan")}</th>
                  <th className="py-2 font-medium">
                    <span className="sr-only">{t("Aksi")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {tagListRows.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-gray-400">
                      {t("Tidak ada tag.")}
                    </td>
                  </tr>
                )}
                {visibleTagListRows.map((tag) => (
                  <tr key={tag.id}>
                    <td className="py-2 text-gray-800 dark:text-white/90">{tag.name}</td>
                    <td className="py-2 text-gray-500 dark:text-gray-400">{tag._count.posts}</td>
                    <td className="py-2 text-gray-500 dark:text-gray-400">
                      {tag.lastUsedAt ? formatShortDate(locale, tag.lastUsedAt) : t("Belum pernah")}
                    </td>
                    <td className="relative py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setOpenTagMenuId(openTagMenuId === tag.id ? null : tag.id)}
                        className="dropdown-toggle text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                        title={t("Aksi lainnya")}
                      >
                        <MoreVertical className="size-4" />
                      </button>
                      <Dropdown
                        isOpen={openTagMenuId === tag.id}
                        onClose={() => setOpenTagMenuId(null)}
                        className="w-36 p-1.5"
                      >
                        <DropdownItem
                          onClick={() => {
                            setOpenTagMenuId(null);
                            renameTag(tag);
                          }}
                        >
                          {t("Ganti nama")}
                        </DropdownItem>
                        <DropdownItem
                          onClick={() => {
                            setOpenTagMenuId(null);
                            deleteTag(tag);
                          }}
                          className="text-error-500 hover:text-error-600!"
                        >
                          {t("Hapus")}
                        </DropdownItem>
                      </Dropdown>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!showAllTags && tagListRows.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllTags(true)}
                className="mt-3 text-sm font-medium text-brand-500 hover:underline"
              >
                {t("Lihat semua tag ({count}) →", { count: tagListRows.length })}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
              <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
                <Sparkles className="h-4 w-4 text-brand-500" />
                {t("Insight Tag")}
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-gray-100 p-3 dark:border-gray-800">
                  <TagIcon className="mb-1.5 h-4 w-4 text-brand-500" />
                  <p className="text-lg font-bold text-gray-800 dark:text-white/90">
                    {tags.length}
                  </p>
                  <p className="text-xs text-gray-400">{t("Total Tag")}</p>
                </div>
                <div className="rounded-lg border border-gray-100 p-3 dark:border-gray-800">
                  <FileText className="mb-1.5 h-4 w-4 text-warning-500" />
                  <p className="text-lg font-bold text-gray-800 dark:text-white/90">
                    {unusedTags.length}
                  </p>
                  <p className="text-xs text-gray-400">{t("Tag Tidak Dipakai")}</p>
                </div>
                <div className="rounded-lg border border-gray-100 p-3 dark:border-gray-800">
                  <Sparkles className="mb-1.5 h-4 w-4 text-yellow-500" />
                  <p className="truncate text-sm font-bold text-gray-800 dark:text-white/90">
                    {topTag?.name ?? "-"}
                  </p>
                  <p className="text-xs text-gray-400">
                    {topTag
                      ? t("{posts} posts", { posts: topTag._count.posts })
                      : t("Tag Paling Banyak")}
                  </p>
                </div>
                <div className="rounded-lg border border-gray-100 p-3 dark:border-gray-800">
                  <Link2 className="mb-1.5 h-4 w-4 text-error-500" />
                  <p className="text-lg font-bold text-gray-800 dark:text-white/90">
                    {duplicateGroups.length}
                  </p>
                  <p className="text-xs text-gray-400">{t("Tag Duplikat")}</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
              <h3 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">
                {t("Tools Tag")}
              </h3>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setMergeOpen(true)}
                  disabled={duplicateGroups.length === 0}
                  className="flex items-center gap-3 rounded-lg border border-gray-100 p-3 text-left hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-800 dark:hover:bg-white/5"
                >
                  <Combine className="h-4 w-4 text-brand-500" />
                  <span>
                    <span className="block text-sm text-gray-700 dark:text-gray-300">
                      {t("Gabungkan Duplikat")}
                    </span>
                    <span className="block text-xs text-gray-400">
                      {t("Satukan tag yang sama")}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={cleanupUnused}
                  disabled={unusedTags.length === 0 || cleanupBusy}
                  className="flex items-center gap-3 rounded-lg border border-gray-100 p-3 text-left hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-800 dark:hover:bg-white/5"
                >
                  <TrashBinIcon className="size-4 text-error-500" />
                  <span>
                    <span className="block text-sm text-gray-700 dark:text-gray-300">
                      {cleanupBusy ? t("Membersihkan…") : t("Bersihkan Tag Tidak Terpakai")}
                    </span>
                    <span className="block text-xs text-gray-400">{t("Hapus tag tanpa post")}</span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog.Root open={previewOpen} onOpenChange={setPreviewOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between">
              <Dialog.Title className="text-base font-semibold text-gray-800 dark:text-white/90">
                {t("Struktur Kategori")}
              </Dialog.Title>
              <Dialog.Close
                className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/5"
                aria-label={t("Tutup")}
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>
            <div className="max-h-96 overflow-y-auto text-sm">
              {categoryTree.length === 0 && (
                <p className="text-gray-400">{t("Belum ada kategori.")}</p>
              )}
              <ul className="flex flex-col gap-1">
                {categoryTree.map(({ category, depth }) => (
                  <li
                    key={category.id}
                    style={{ paddingLeft: depth * 16 }}
                    className="text-gray-700 dark:text-gray-300"
                  >
                    {depth > 0 && "— "}
                    {category.name}
                  </li>
                ))}
              </ul>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={mergeOpen} onOpenChange={setMergeOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between">
              <Dialog.Title className="text-base font-semibold text-gray-800 dark:text-white/90">
                {t("Gabungkan Tag Duplikat")}
              </Dialog.Title>
              <Dialog.Close
                className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/5"
                aria-label={t("Tutup")}
              >
                <X className="h-4 w-4" />
              </Dialog.Close>
            </div>
            {duplicateGroups.length === 0 ? (
              <p className="text-sm text-gray-400">{t("Tidak ada tag duplikat terdeteksi.")}</p>
            ) : (
              <div className="flex max-h-96 flex-col gap-4 overflow-y-auto">
                {duplicateGroups.map((group) => {
                  const target = [...group].sort((a, b) => b._count.posts - a._count.posts)[0];
                  return (
                    <div
                      key={group.map((t) => t.id).join("-")}
                      className="rounded-lg border border-gray-200 p-3 dark:border-gray-800"
                    >
                      <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                        {t(
                          '{count} tag dengan nama sama — akan digabung ke "{name}" ({posts} posts, paling banyak dipakai).',
                          { count: group.length, name: target.name, posts: target._count.posts },
                        )}
                      </p>
                      <div className="mb-3 flex flex-wrap gap-2">
                        {group.map((tag) => (
                          <span
                            key={tag.id}
                            className={`rounded-md px-2 py-1 text-xs font-medium ${
                              tag.id === target.id
                                ? "bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
                                : "bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-gray-400"
                            }`}
                          >
                            {tag.name} ({tag._count.posts})
                          </span>
                        ))}
                      </div>
                      <Button
                        size="sm"
                        loading={mergeBusy}
                        onClick={() => mergeGroup(group, target.id)}
                        startIcon={<Combine className="h-4 w-4" />}
                      >
                        {t("Gabungkan")}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <TranslationPicker
        entity="category"
        title={t("Category translations")}
        options={categories.map((category) => ({ id: category.id, label: category.name }))}
      />
    </div>
  );
}
