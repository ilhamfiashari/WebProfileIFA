"use client";

import ImageUploadField from "@/components/form/ImageUploadField";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import {
  Box,
  Eye as EyeIcon,
  FileText,
  Image as ImageIcon,
  Link as LinkIcon,
  ListChecks,
  PenLine,
  Tag,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminFormLayout } from "./AdminFormLayout";
import { AdminPreviewCard } from "./AdminPreviewCard";
import { AdminTipsCard } from "./AdminTipsCard";

type Kind = "posts" | "projects";

type ContentValues = {
  slug: string;
  title: string;
  summary: string;
  content: string;
  image: string;
  published: boolean;
  tag: string;
  link: string;
  category: string;
};

const EMPTY: ContentValues = {
  slug: "",
  title: "",
  summary: "",
  content: "",
  image: "",
  published: false,
  tag: "",
  link: "",
  category: "",
};

const CATEGORY_SUGGESTIONS = [
  msg("Hibah Prototype"),
  msg("Hibah Penelitian Dasar Pemula"),
  msg("Hibah Penelitian Fundamental Reguler"),
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function ContentForm({
  kind,
  initial,
  originalSlug,
}: {
  kind: Kind;
  initial?: Partial<ContentValues>;
  originalSlug?: string;
}) {
  const t = useT();
  const router = useRouter();
  const isEdit = Boolean(originalSlug);
  const [values, setValues] = useState<ContentValues>({ ...EMPTY, ...initial });
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const set = <K extends keyof ContentValues>(key: K, value: ContentValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const handleTitleChange = (title: string) => {
    set("title", title);
    if (!slugTouched) set("slug", slugify(title));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    const payload: Record<string, unknown> = {
      slug: values.slug,
      title: values.title,
      summary: values.summary,
      content: values.content,
      image: values.image || undefined,
      published: values.published,
    };
    if (kind === "posts") payload.tag = values.tag || undefined;
    if (kind === "projects") {
      payload.link = values.link || undefined;
      payload.category = values.category || undefined;
    }

    try {
      const url = originalSlug
        ? `/api/admin/${kind}/${encodeURIComponent(originalSlug)}`
        : `/api/admin/${kind}`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Failed to save"));
      }

      router.push(`/admin-ifa/${kind}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save"));
      setSubmitting(false);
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
      const res = await fetch(`/api/admin/${kind}/${encodeURIComponent(originalSlug)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(t("Failed to delete"));
      router.push(`/admin-ifa/${kind}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to delete"));
      setDeleting(false);
    }
  };

  // Projects gets the header card + tips/preview sidebar (see the
  // screenshots this matches); Posts keeps its existing plain layout —
  // scope was explicitly limited to the examples shown, not every kind
  // this shared form serves.
  const formCard = (
    <form
      onSubmit={handleSubmit}
      className={`flex w-full flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3 ${kind === "posts" ? "max-w-2xl" : ""}`}
    >
      {kind === "projects" && (
        <div className="flex items-center gap-3 border-b border-gray-100 pb-4 dark:border-gray-800">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <FileText className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-semibold text-gray-800 dark:text-white/90">
              {t("Informasi proyek")}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t("Lengkapi detail proyek yang akan dipublikasikan.")}
            </p>
          </div>
        </div>
      )}

      <div>
        <Label htmlFor="content-title">{t("Title")}</Label>
        <Input
          id="content-title"
          name="title"
          value={values.title}
          onChange={(e) => handleTitleChange(e.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor="content-slug">{t("Slug")}</Label>
        <Input
          id="content-slug"
          name="slug"
          value={values.slug}
          onChange={(e) => {
            setSlugTouched(true);
            set("slug", slugify(e.target.value));
          }}
          hint={t("Used in the URL — changing it changes the published link.")}
          required
        />
      </div>
      <div>
        <Label htmlFor="content-summary">{t("Summary")}</Label>
        <TextArea rows={2} value={values.summary} onChange={(value) => set("summary", value)} />
      </div>
      {kind === "posts" && (
        <div>
          <Label htmlFor="content-tag">{t("Tag")}</Label>
          <Input
            id="content-tag"
            name="tag"
            placeholder={t("e.g. Update")}
            value={values.tag}
            onChange={(e) => set("tag", e.target.value)}
          />
        </div>
      )}
      {kind === "projects" && (
        <>
          <div>
            <Label htmlFor="content-link">{t("External link")}</Label>
            <Input
              id="content-link"
              name="link"
              placeholder={t("https://…")}
              value={values.link}
              onChange={(e) => set("link", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="content-category">{t("Category")}</Label>
            <Input
              id="content-category"
              name="category"
              placeholder={t("e.g. Hibah Prototype")}
              value={values.category}
              onChange={(e) => set("category", e.target.value)}
              hint={t("Used to filter projects on the public site. Free text — e.g. {v}.", {
                v: CATEGORY_SUGGESTIONS.join(", "),
              })}
            />
          </div>
        </>
      )}
      <ImageUploadField
        id="content-image"
        label={t("Cover image")}
        value={values.image}
        onChange={(url) => set("image", url)}
      />
      <div>
        <Label htmlFor="content-body">{t("Content (Markdown)")}</Label>
        <TextArea rows={14} value={values.content} onChange={(value) => set("content", value)} />
      </div>

      <Switch
        key={isEdit ? originalSlug : "new"}
        label={values.published ? t("Published") : t("Draft")}
        defaultChecked={values.published}
        onChange={(checked) => set("published", checked)}
      />

      {error && <Alert variant="error" title={t("Something went wrong")} message={error} />}

      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-3">
          <Button type="submit" size="sm" loading={submitting}>
            {isEdit ? t("Save changes") : t("Create")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => router.push(`/admin-ifa/${kind}`)}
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
    </form>
  );

  if (kind !== "projects") return formCard;

  return (
    <AdminFormLayout
      form={formCard}
      aside={
        <>
          <AdminTipsCard
            title={t("Panduan penulisan")}
            description={t("Ikuti panduan berikut untuk hasil yang lebih baik.")}
            items={[
              {
                icon: PenLine,
                title: t("Tulis judul yang jelas dan menarik"),
                text: t("Gunakan judul yang deskriptif dan mudah dipahami oleh pengunjung."),
              },
              {
                icon: ListChecks,
                title: t("Gunakan slug yang SEO friendly"),
                text: t(
                  "Hanya huruf kecil, angka, dan tanda strip (-). Contoh: aplikasi-manajemen-siswa.",
                ),
              },
              {
                icon: ImageIcon,
                title: t("Siapkan gambar sampul yang representatif"),
                text: t(
                  "Gunakan gambar berukuran 1200 × 630 piksel (rasio 1.91:1), format PNG atau JPG, maksimal 1 MB.",
                ),
              },
              {
                icon: LinkIcon,
                title: t("Tambahkan tautan eksternal (opsional)"),
                text: t(
                  "Link ke demo, repositori GitHub, atau website terkait untuk memberikan referensi tambahan.",
                ),
              },
              {
                icon: FileText,
                title: t("Gunakan konten Markdown"),
                text: t(
                  "Anda bisa menggunakan heading, list, kode, gambar, dan format lainnya dengan Markdown.",
                ),
              },
            ]}
          />
          <AdminPreviewCard
            title={t("Preview ringkas")}
            description={t("Contoh tampilan proyek di situs publik.")}
            rows={[
              { icon: PenLine, label: t("Judul"), value: values.title },
              { icon: Tag, label: t("Kategori"), value: values.category },
              {
                icon: EyeIcon,
                label: t("Status"),
                value: values.published ? t("Akan dipublikasikan") : t("Draft"),
              },
              {
                icon: LinkIcon,
                label: t("Tautan"),
                value: values.link,
              },
              {
                icon: Box,
                label: t("Cover"),
                value: values.image ? t("Sudah dipilih") : "",
              },
            ]}
          />
        </>
      }
    />
  );
}
