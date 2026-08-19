"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Button from "@/components/ui/button/Button";
import Alert from "@/components/ui/alert/Alert";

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
  "Hibah Prototype",
  "Hibah Penelitian Dasar Pemula",
  "Hibah Penelitian Fundamental Reguler",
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
      const url = isEdit
        ? `/api/admin/${kind}/${encodeURIComponent(originalSlug!)}`
        : `/api/admin/${kind}`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to save");
      }

      router.push(`/admin-ifa/${kind}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!originalSlug) return;
    if (!window.confirm(`Delete "${values.title || originalSlug}"? This cannot be undone.`)) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/${kind}/${encodeURIComponent(originalSlug)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      router.push(`/admin-ifa/${kind}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete");
      setDeleting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full max-w-2xl flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3"
    >
      <div>
        <Label htmlFor="content-title">Title</Label>
        <Input
          id="content-title"
          name="title"
          value={values.title}
          onChange={(e) => handleTitleChange(e.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor="content-slug">Slug</Label>
        <Input
          id="content-slug"
          name="slug"
          value={values.slug}
          onChange={(e) => {
            setSlugTouched(true);
            set("slug", slugify(e.target.value));
          }}
          hint="Used in the URL — changing it changes the published link."
          required
        />
      </div>
      <div>
        <Label htmlFor="content-summary">Summary</Label>
        <TextArea
          rows={2}
          value={values.summary}
          onChange={(value) => set("summary", value)}
        />
      </div>
      {kind === "posts" && (
        <div>
          <Label htmlFor="content-tag">Tag</Label>
          <Input
            id="content-tag"
            name="tag"
            placeholder="e.g. Update"
            value={values.tag}
            onChange={(e) => set("tag", e.target.value)}
          />
        </div>
      )}
      {kind === "projects" && (
        <>
          <div>
            <Label htmlFor="content-link">External link</Label>
            <Input
              id="content-link"
              name="link"
              placeholder="https://…"
              value={values.link}
              onChange={(e) => set("link", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="content-category">Category</Label>
            <Input
              id="content-category"
              name="category"
              placeholder="e.g. Hibah Prototype"
              value={values.category}
              onChange={(e) => set("category", e.target.value)}
              hint={`Used to filter projects on the public site. Free text — e.g. ${CATEGORY_SUGGESTIONS.join(", ")}.`}
            />
          </div>
        </>
      )}
      <div>
        <Label htmlFor="content-image">Cover image URL</Label>
        <Input
          id="content-image"
          name="image"
          placeholder="https://…"
          value={values.image}
          onChange={(e) => set("image", e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="content-body">Content (Markdown / MDX)</Label>
        <TextArea
          rows={14}
          value={values.content}
          onChange={(value) => set("content", value)}
        />
      </div>

      <Switch
        key={isEdit ? originalSlug : "new"}
        label={values.published ? "Published" : "Draft"}
        defaultChecked={values.published}
        onChange={(checked) => set("published", checked)}
      />

      {error && <Alert variant="error" title="Something went wrong" message={error} />}

      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-3">
          <Button type="submit" size="sm" loading={submitting}>
            {isEdit ? "Save changes" : "Create"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => router.push(`/admin-ifa/${kind}`)}
          >
            Cancel
          </Button>
        </div>
        {isEdit && (
          <Button type="button" variant="danger" size="sm" onClick={handleDelete} loading={deleting}>
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}
