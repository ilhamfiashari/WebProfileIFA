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
  BookOpen,
  Building2,
  Eye as EyeIcon,
  FileText,
  Image as ImageIcon,
  ListOrdered,
  Tag,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminFormLayout } from "../_shared/AdminFormLayout";
import { AdminPreviewCard } from "../_shared/AdminPreviewCard";
import { AdminTipsCard } from "../_shared/AdminTipsCard";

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
  institution: msg("Institut Teknologi Sumatera"),
  description: "",
  image: "",
  classification: "Pilihan",
  order: "0",
  published: true,
};

export function CourseForm({ id, initial }: { id?: string; initial?: Partial<Values> }) {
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
        throw new Error(t(data?.message || "Failed to save"));
      }

      router.push("/admin-ifa/courses");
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
      const res = await fetch(`/api/admin/courses/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      router.push("/admin-ifa/courses");
      router.refresh();
    } catch {
      setError(t("Failed to delete. Please try again."));
      setDeleting(false);
    }
  };

  return (
    <AdminFormLayout
      form={
        <form
          onSubmit={handleSubmit}
          className="flex w-full flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3"
        >
          <div className="flex items-center gap-3 border-b border-gray-100 pb-4 dark:border-gray-800">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <BookOpen className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold text-gray-800 dark:text-white/90">
                {t("Informasi mata kuliah")}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("Lengkapi informasi mata kuliah dengan benar dan jelas.")}
              </p>
            </div>
          </div>

          <div>
            <Label htmlFor="name">{t("Course name")}</Label>
            <Input
              id="name"
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="classification">{t("Course classification")}</Label>
            <select
              id="classification"
              value={values.classification}
              onChange={(e) => set("classification", e.target.value as Values["classification"])}
              className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            >
              <option value="Wajib">{t("MK Wajib")}</option>
              <option value="Pilihan">{t("MK Pilihan")}</option>
            </select>
          </div>
          <div>
            <Label htmlFor="institution">{t("Institution (optional)")}</Label>
            <Input
              id="institution"
              value={values.institution}
              onChange={(e) => set("institution", e.target.value)}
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
          <ImageUploadField
            id="image"
            label={t("Image (optional)")}
            value={values.image}
            onChange={(url) => set("image", url)}
          />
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
                onClick={() => router.push("/admin-ifa/courses")}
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
      }
      aside={
        <>
          <AdminTipsCard
            title={t("Panduan pengisian")}
            description={t("Beberapa tips untuk mengisi mata kuliah dengan baik.")}
            items={[
              {
                icon: BookOpen,
                title: t("Gunakan nama mata kuliah resmi"),
                text: t("Tulis nama mata kuliah sesuai kurikulum program studi."),
              },
              {
                icon: Tag,
                title: t("Pilih klasifikasi yang tepat"),
                text: t(
                  "Tentukan apakah mata kuliah ini termasuk MK Wajib atau MK Pilihan sesuai kurikulum.",
                ),
              },
              {
                icon: Building2,
                title: t("Institusi bersifat opsional"),
                text: t(
                  "Defaultnya Institut Teknologi Sumatera — ubah hanya jika mata kuliah berasal dari institusi lain, misalnya kelas daring eksternal.",
                ),
              },
              {
                icon: FileText,
                title: t("Tulis deskripsi singkat"),
                text: t(
                  "Ringkas tujuan dan cakupan mata kuliah agar mahasiswa memahami gambaran umumnya.",
                ),
              },
              {
                icon: ImageIcon,
                title: t("Unggah gambar sampul (opsional)"),
                text: t(
                  "Gambar sampul yang representatif membuat halaman mata kuliah lebih menarik (format PNG/JPG, maksimal 1 MB).",
                ),
              },
            ]}
          />
          <AdminPreviewCard
            title={t("Preview ringkas")}
            description={t("Berikut adalah pratinjau mata kuliah yang akan ditampilkan.")}
            rows={[
              { icon: BookOpen, label: t("Nama mata kuliah"), value: values.name },
              {
                icon: Tag,
                label: t("Klasifikasi"),
                value: values.classification === "Wajib" ? t("MK Wajib") : t("MK Pilihan"),
              },
              { icon: Building2, label: t("Institusi"), value: values.institution },
              {
                icon: EyeIcon,
                label: t("Status"),
                value: values.published ? t("Diterbitkan") : t("Draft"),
              },
              { icon: ListOrdered, label: t("Urutan"), value: values.order },
            ]}
          />
        </>
      }
    />
  );
}
