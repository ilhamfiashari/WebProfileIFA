"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Values = {
  institution: string;
  degree: string;
  field: string;
  location: string;
  description: string;
  order: string;
  published: boolean;
};

const EMPTY: Values = {
  institution: "",
  degree: "",
  field: "",
  location: "",
  description: "",
  order: "0",
  published: true,
};

export function EducationForm({ id, initial }: { id?: string; initial?: Partial<Values> }) {
  const t = useT();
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
      institution: values.institution,
      degree: values.degree,
      field: values.field,
      location: values.location || undefined,
      description: values.description || undefined,
      order: Number(values.order) || 0,
      published: values.published,
    };

    try {
      const url = isEdit
        ? `/api/admin/education/${encodeURIComponent(id!)}`
        : `/api/admin/education`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Failed to save"));
      }

      router.push("/admin-ifa/education");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save"));
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    if (
      !window.confirm(
        t('Delete "{institution}"? This cannot be undone.', { institution: values.institution }),
      )
    )
      return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/education/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.push("/admin-ifa/education");
      router.refresh();
    } catch {
      setError(t("Failed to delete. Please try again."));
      setDeleting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full max-w-2xl flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3"
    >
      <div>
        <Label htmlFor="institution">{t("Institution")}</Label>
        <Input
          id="institution"
          value={values.institution}
          onChange={(e) => set("institution", e.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor="degree">{t("Degree")}</Label>
        <Input
          id="degree"
          placeholder={t("e.g. Master's Degree (M.T.)")}
          value={values.degree}
          onChange={(e) => set("degree", e.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor="field">{t("Field")}</Label>
        <Input
          id="field"
          placeholder={t("e.g. Computer Science")}
          value={values.field}
          onChange={(e) => set("field", e.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor="location">{t("Location")}</Label>
        <Input
          id="location"
          placeholder={t("e.g. Bandung, Indonesia")}
          value={values.location}
          onChange={(e) => set("location", e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="description">{t("Description (optional)")}</Label>
        <TextArea
          rows={3}
          value={values.description}
          onChange={(value) => set("description", value)}
        />
      </div>
      <div>
        <Label htmlFor="order">{t("Display order")}</Label>
        <Input
          id="order"
          type="number"
          value={values.order}
          onChange={(e) => set("order", e.target.value)}
          hint={t("Lower numbers appear first.")}
        />
      </div>

      <Switch
        key={isEdit ? id : "new"}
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
            onClick={() => router.push("/admin-ifa/education")}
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
}
