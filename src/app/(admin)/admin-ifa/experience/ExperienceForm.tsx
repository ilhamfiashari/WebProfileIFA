"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Button from "@/components/ui/button/Button";
import Alert from "@/components/ui/alert/Alert";

type Values = {
  position: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  isPresent: boolean;
  description: string;
  achievements: string;
  skills: string;
  companyUrl: string;
  logo: string;
  order: string;
  published: boolean;
};

const EMPTY: Values = {
  position: "",
  company: "",
  location: "",
  startDate: "",
  endDate: "",
  isPresent: true,
  description: "",
  achievements: "",
  skills: "",
  companyUrl: "",
  logo: "",
  order: "0",
  published: true,
};

export function ExperienceForm({ id, initial }: { id?: string; initial?: Partial<Values> }) {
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
      position: values.position,
      company: values.company,
      location: values.location,
      startDate: values.startDate ? new Date(values.startDate).toISOString() : undefined,
      endDate: values.isPresent
        ? null
        : values.endDate
          ? new Date(values.endDate).toISOString()
          : null,
      description: values.description,
      achievements: values.achievements,
      skills: values.skills,
      companyUrl: values.companyUrl || undefined,
      logo: values.logo || undefined,
      order: Number(values.order) || 0,
      published: values.published,
    };

    try {
      const url = isEdit ? `/api/admin/experience/${encodeURIComponent(id!)}` : `/api/admin/experience`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to save");
      }

      router.push("/admin-ifa/experience");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    if (!window.confirm(`Delete "${values.position}"? This cannot be undone.`)) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/experience/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      router.push("/admin-ifa/experience");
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
        <Label htmlFor="position">Position</Label>
        <Input id="position" value={values.position} onChange={(e) => set("position", e.target.value)} required />
      </div>
      <div>
        <Label htmlFor="company">Company / Institution</Label>
        <Input id="company" value={values.company} onChange={(e) => set("company", e.target.value)} required />
      </div>
      <div>
        <Label htmlFor="location">Location</Label>
        <Input id="location" value={values.location} onChange={(e) => set("location", e.target.value)} required />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="startDate">Start date</Label>
          <Input
            id="startDate"
            type="date"
            value={values.startDate}
            onChange={(e) => set("startDate", e.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="endDate">End date</Label>
          <Input
            id="endDate"
            type="date"
            value={values.endDate}
            onChange={(e) => set("endDate", e.target.value)}
            disabled={values.isPresent}
          />
        </div>
      </div>
      <Switch
        key={isEdit ? `${id}-present` : "new-present"}
        label={values.isPresent ? "Currently ongoing (Present)" : "Has an end date"}
        defaultChecked={values.isPresent}
        onChange={(checked) => set("isPresent", checked)}
      />
      <div>
        <Label htmlFor="description">Role summary (one bullet per line)</Label>
        <TextArea rows={4} value={values.description} onChange={(value) => set("description", value)} />
      </div>
      <div>
        <Label htmlFor="achievements">Achievements (one bullet per line)</Label>
        <TextArea rows={4} value={values.achievements} onChange={(value) => set("achievements", value)} />
      </div>
      <div>
        <Label htmlFor="skills">Skills (one per line)</Label>
        <TextArea rows={3} value={values.skills} onChange={(value) => set("skills", value)} />
      </div>
      <div>
        <Label htmlFor="companyUrl">Company URL (optional)</Label>
        <Input
          id="companyUrl"
          placeholder="https://…"
          value={values.companyUrl}
          onChange={(e) => set("companyUrl", e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="logo">Logo URL (optional)</Label>
        <Input
          id="logo"
          placeholder="https://…"
          value={values.logo}
          onChange={(e) => set("logo", e.target.value)}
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
            onClick={() => router.push("/admin-ifa/experience")}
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
