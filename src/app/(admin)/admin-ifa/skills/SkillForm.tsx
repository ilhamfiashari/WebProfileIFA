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
  name: string;
  description: string;
  details: string;
  rating: string;
  icon: string;
  order: string;
  published: boolean;
};

const EMPTY: Values = {
  name: "",
  description: "",
  details: "",
  rating: "3",
  icon: "",
  order: "0",
  published: true,
};

const ICON_HINT =
  "shield, cpu, javascript, typescript, nextjs, nestjs, flutter, dart, vite, bootstrap, gmail, linkedin, instagram, threads, gitHub, star";

export function SkillForm({ id, initial }: { id?: string; initial?: Partial<Values> }) {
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
      name: values.name,
      description: values.description,
      details: values.details,
      rating: Number(values.rating) || 1,
      icon: values.icon,
      order: Number(values.order) || 0,
      published: values.published,
    };

    try {
      const url = id ? `/api/admin/skills/${encodeURIComponent(id)}` : "/api/admin/skills";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Failed to save"));
      }

      router.push("/admin-ifa/skills");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to save"));
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    if (!window.confirm(t('Delete "{name}"? This cannot be undone.', { name: values.name })))
      return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/skills/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      router.push("/admin-ifa/skills");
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
        <Label htmlFor="name">{t("Name")}</Label>
        <Input
          id="name"
          value={values.name}
          onChange={(e) => set("name", e.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor="description">{t("Description")}</Label>
        <TextArea
          rows={3}
          value={values.description}
          onChange={(value) => set("description", value)}
        />
      </div>
      <div>
        <Label htmlFor="details">{t("Detailed capabilities (one per line)")}</Label>
        <TextArea rows={8} value={values.details} onChange={(value) => set("details", value)} />
      </div>
      <div>
        <Label htmlFor="icon">{t("Icon key")}</Label>
        <Input
          id="icon"
          placeholder={t("e.g. nextjs")}
          value={values.icon}
          onChange={(e) => set("icon", e.target.value)}
          hint={t("Valid keys: {ICON_HINT}", { ICON_HINT })}
          required
        />
      </div>
      <div>
        <Label htmlFor="rating">{t("Rating (1–5)")}</Label>
        <Input
          id="rating"
          type="number"
          min="1"
          max="5"
          value={values.rating}
          onChange={(e) => set("rating", e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="order">{t("Display order")}</Label>
        <Input
          id="order"
          type="number"
          value={values.order}
          onChange={(e) => set("order", e.target.value)}
          hint={t(
            "Lower numbers appear first (skills are also sorted by rating on the public site).",
          )}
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
            onClick={() => router.push("/admin-ifa/skills")}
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
