"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Values = {
  name: string;
  institution: string;
  description: string;
  image: string;
  classification: "Wajib" | "Pilihan";
  order: string;
  published: boolean;
};

const EMPTY: Values = {
  name: "",
  institution: "Institut Teknologi Sumatera",
  description: "",
  image: "",
  classification: "Pilihan",
  order: "0",
  published: true,
};

export function CourseForm({ id, initial }: { id?: string; initial?: Partial<Values> }) {
  const router = useRouter();
  const isEdit = Boolean(id);
  const [values, setValues] = useState<Values>({ ...EMPTY, ...initial });
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    const payload = {
      name: values.name,
      institution: values.institution || undefined,
      description: values.description || undefined,
      image: values.image || undefined,
      classification: values.classification,
      order: Number(values.order) || 0,
      published: values.published,
    };

    try {
      const url = id ? `/api/admin/courses/${encodeURIComponent(id)}` : "/api/admin/courses";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to save");
      }

      router.push("/admin-ifa/courses");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    if (!window.confirm(`Delete "${values.name}"? This cannot be undone.`)) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/courses/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      router.push("/admin-ifa/courses");
      router.refresh();
    } catch {
      setError("Failed to delete. Please try again.");
      setDeleting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full max-w-2xl flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3"
    >
      <div>
        <Label htmlFor="name">Course name</Label>
        <Input
          id="name"
          value={values.name}
          onChange={(e) => set("name", e.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor="classification">Course classification</Label>
        <select
          id="classification"
          value={values.classification}
          onChange={(e) => set("classification", e.target.value as Values["classification"])}
          className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
        >
          <option value="Wajib">MK Wajib</option>
          <option value="Pilihan">MK Pilihan</option>
        </select>
      </div>
      <div>
        <Label htmlFor="institution">Institution (optional)</Label>
        <Input
          id="institution"
          value={values.institution}
          onChange={(e) => set("institution", e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="description">Description (optional)</Label>
        <TextArea
          rows={3}
          value={values.description}
          onChange={(value) => set("description", value)}
        />
      </div>
      <div>
        <Label htmlFor="image">Image path (optional)</Label>
        <Input
          id="image"
          placeholder="e.g. /images/courses/operating-systems.webp"
          value={values.image}
          onChange={(e) => set("image", e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="order">Display order</Label>
        <Input
          id="order"
          type="number"
          value={values.order}
          onChange={(e) => set("order", e.target.value)}
          hint="Lower numbers appear first."
        />
      </div>

      <Switch
        key={isEdit ? id : "new"}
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
            onClick={() => router.push("/admin-ifa/courses")}
          >
            Cancel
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
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}
