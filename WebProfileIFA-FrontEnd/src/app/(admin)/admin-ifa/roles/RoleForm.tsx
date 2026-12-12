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
import { AdminFormLayout } from "../_shared/AdminFormLayout";
import { AdminTipsCard } from "../_shared/AdminTipsCard";

type Values = {
  name: string;
  description: string;
  category: string;
  isActive: boolean;
};

const EMPTY: Values = { name: "", description: "", category: "", isActive: true };

export function RoleForm({
  id,
  initial,
  isSystem = false,
  memberCount = 0,
}: {
  id?: string;
  initial?: Partial<Values>;
  isSystem?: boolean;
  memberCount?: number;
}) {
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

    const payload = isSystem
      ? {
          description: values.description || undefined,
          category: values.category || undefined,
          isActive: values.isActive,
        }
      : {
          name: values.name,
          description: values.description || undefined,
          category: values.category || undefined,
          isActive: values.isActive,
        };

    try {
      const url = id ? `/api/admin/roles/${encodeURIComponent(id)}` : "/api/admin/roles";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Failed to save"));
      }

      router.push("/admin-ifa/roles");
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
      const res = await fetch(`/api/admin/roles/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to delete");
      }
      router.push("/admin-ifa/roles");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to delete. Please try again."));
      setDeleting(false);
    }
  };

  const canDelete = isEdit && !isSystem && memberCount === 0;

  return (
    <AdminFormLayout
      form={
        <form
          onSubmit={handleSubmit}
          className="flex w-full flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3"
        >
          <div>
            <Label htmlFor="name">{t("Nama role")}</Label>
            <Input
              id="name"
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
              disabled={isSystem}
              required
            />
            {isSystem && (
              <p className="mt-1 text-xs text-gray-400">
                {t("Nama role sistem tidak dapat diubah.")}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="category">{t("Kategori (opsional)")}</Label>
            <Input
              id="category"
              value={values.category}
              onChange={(e) => set("category", e.target.value)}
              placeholder={t("mis. Sistem, Akademik, Operasional")}
            />
          </div>
          <div>
            <Label htmlFor="description">{t("Deskripsi (opsional)")}</Label>
            <TextArea
              rows={3}
              value={values.description}
              onChange={(value) => set("description", value)}
            />
          </div>

          <Switch
            key={isEdit ? id : "new"}
            label={values.isActive ? t("Aktif") : t("Nonaktif")}
            defaultChecked={values.isActive}
            onChange={(checked) => set("isActive", checked)}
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
                onClick={() => router.push("/admin-ifa/roles")}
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
                disabled={!canDelete}
              >
                {t("Delete")}
              </Button>
            )}
          </div>
          {isEdit && !canDelete && (
            <p className="text-right text-xs text-gray-400">
              {isSystem
                ? t("Role sistem tidak dapat dihapus.")
                : t("Pindahkan semua anggota sebelum menghapus role ini.")}
            </p>
          )}
        </form>
      }
      aside={
        <AdminTipsCard
          title={t("Panduan pengisian")}
          items={[
            { text: t("Nama role harus unik dan mudah dikenali (mis. Operator, Auditor).") },
            {
              text: t(
                "Kategori membantu mengelompokkan role di daftar, misalnya Sistem, Akademik, atau Operasional.",
              ),
            },
            {
              text: t(
                "Hak akses modul dan upload diatur terpisah di tab \"Hak Akses Modul\" dan \"Hak Akses Upload\" setelah role dibuat.",
              ),
            },
          ]}
        />
      }
    />
  );
}
