"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Column,
  Feedback,
  Input,
  Row,
  Switch,
  Text,
  Textarea,
} from "@once-ui-system/core";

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
};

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
    if (kind === "projects") payload.link = values.link || undefined;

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
    <Column as="form" onSubmit={handleSubmit} fillWidth gap="16" style={{ maxWidth: 720 }}>
      <Input
        id="content-title"
        name="title"
        label="Title"
        value={values.title}
        onChange={(e) => handleTitleChange(e.target.value)}
        required
      />
      <Input
        id="content-slug"
        name="slug"
        label="Slug"
        description="Used in the URL — changing it changes the published link."
        value={values.slug}
        onChange={(e) => {
          setSlugTouched(true);
          set("slug", slugify(e.target.value));
        }}
        required
      />
      <Textarea
        id="content-summary"
        name="summary"
        label="Summary"
        lines={2}
        value={values.summary}
        onChange={(e) => set("summary", e.target.value)}
        required
      />
      {kind === "posts" && (
        <Input
          id="content-tag"
          name="tag"
          label="Tag"
          placeholder="e.g. Update"
          value={values.tag}
          onChange={(e) => set("tag", e.target.value)}
        />
      )}
      {kind === "projects" && (
        <Input
          id="content-link"
          name="link"
          label="External link"
          placeholder="https://…"
          value={values.link}
          onChange={(e) => set("link", e.target.value)}
        />
      )}
      <Input
        id="content-image"
        name="image"
        label="Cover image URL"
        placeholder="https://…"
        value={values.image}
        onChange={(e) => set("image", e.target.value)}
      />
      <Textarea
        id="content-body"
        name="content"
        label="Content (Markdown / MDX)"
        lines={16}
        resize="vertical"
        value={values.content}
        onChange={(e) => set("content", e.target.value)}
        required
      />
      <Row fillWidth vertical="center" gap="12">
        <Switch
          isChecked={values.published}
          onToggle={() => set("published", !values.published)}
          ariaLabel="Published"
        />
        <Text variant="body-default-s">{values.published ? "Published" : "Draft"}</Text>
      </Row>

      {error && <Feedback variant="danger" title="Something went wrong" description={error} />}

      <Row fillWidth gap="12" horizontal="between">
        <Row gap="12">
          <Button type="submit" size="m" loading={submitting}>
            {isEdit ? "Save changes" : "Create"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="m"
            onClick={() => router.push(`/admin-ifa/${kind}`)}
          >
            Cancel
          </Button>
        </Row>
        {isEdit && (
          <Button type="button" variant="danger" size="m" onClick={handleDelete} loading={deleting}>
            Delete
          </Button>
        )}
      </Row>
    </Column>
  );
}
