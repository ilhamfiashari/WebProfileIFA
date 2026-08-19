"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Switch from "@/components/form/switch/Switch";
import Button from "@/components/ui/button/Button";
import Alert from "@/components/ui/alert/Alert";

type Values = {
  name: string;
  issuer: string;
  issueDate: string;
  credentialUrl: string;
  image: string;
  order: string;
  published: boolean;
};

const EMPTY: Values = {
  name: "",
  issuer: "",
  issueDate: "",
  credentialUrl: "",
  image: "",
  order: "0",
  published: true,
};

export function CertificationForm({ id, initial }: { id?: string; initial?: Partial<Values> }) {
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
      issuer: values.issuer,
      issueDate: values.issueDate,
      credentialUrl: values.credentialUrl || undefined,
      image: values.image || undefined,
      order: Number(values.order) || 0,
      published: values.published,
    };

    try {
      const url = isEdit
        ? `/api/admin/certifications/${encodeURIComponent(id!)}`
        : `/api/admin/certifications`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to save");
      }

      router.push("/admin-ifa/certifications");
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
      const res = await fetch(`/api/admin/certifications/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.push("/admin-ifa/certifications");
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
        <Label htmlFor="name">Certification name</Label>
        <Input id="name" value={values.name} onChange={(e) => set("name", e.target.value)} required />
      </div>
      <div>
        <Label htmlFor="issuer">Issuer</Label>
        <Input id="issuer" value={values.issuer} onChange={(e) => set("issuer", e.target.value)} required />
      </div>
      <div>
        <Label htmlFor="issueDate">Issue date</Label>
        <Input
          id="issueDate"
          placeholder="e.g. 2024 or January 2024"
          value={values.issueDate}
          onChange={(e) => set("issueDate", e.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor="credentialUrl">Credential URL (optional)</Label>
        <Input
          id="credentialUrl"
          placeholder="https://…"
          value={values.credentialUrl}
          onChange={(e) => set("credentialUrl", e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="image">Image URL (optional)</Label>
        <Input
          id="image"
          placeholder="https://…"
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
            onClick={() => router.push("/admin-ifa/certifications")}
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
