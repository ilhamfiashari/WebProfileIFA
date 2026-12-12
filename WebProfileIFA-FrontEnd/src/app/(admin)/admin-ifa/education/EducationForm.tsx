"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import {
  Building2,
  Eye as EyeIcon,
  FileText,
  GraduationCap,
  ListOrdered,
  MapPin,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminFormLayout } from "../_shared/AdminFormLayout";
import { AdminPreviewCard } from "../_shared/AdminPreviewCard";
import { AdminTipsCard } from "../_shared/AdminTipsCard";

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
    <AdminFormLayout
      form={
        <form
          onSubmit={handleSubmit}
          className="flex w-full flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3"
        >
          <div className="flex items-center gap-3 border-b border-gray-100 pb-4 dark:border-gray-800">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold text-gray-800 dark:text-white/90">
                {t("Informasi pendidikan")}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("Lengkapi informasi riwayat pendidikan dengan benar dan jelas.")}
              </p>
            </div>
          </div>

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
      }
      aside={
        <>
          <AdminTipsCard
            title={t("Panduan pengisian")}
            description={t("Beberapa tips untuk mengisi riwayat pendidikan dengan baik.")}
            items={[
              {
                icon: Building2,
                title: t("Gunakan nama institusi yang resmi"),
                text: t(
                  "Tulis nama institusi sesuai dengan dokumen resmi, hindari singkatan yang tidak umum.",
                ),
              },
              {
                icon: GraduationCap,
                title: t("Tulis gelar dengan lengkap"),
                text: t(
                  "Cantumkan gelar akademik secara lengkap, misalnya Magister Teknik (M.T.).",
                ),
              },
              {
                icon: FileText,
                title: t("Pilih bidang studi yang sesuai"),
                text: t(
                  "Isi kolom dengan bidang ilmu atau program studi yang relevan dengan pendidikan yang ditempuh.",
                ),
              },
              {
                icon: MapPin,
                title: t("Cantumkan lokasi institusi"),
                text: t("Tulis kota dan negara institusi, misalnya Bandung, Indonesia."),
              },
              {
                icon: FileText,
                title: t("Tambahkan deskripsi (opsional)"),
                text: t(
                  "Gunakan deskripsi singkat untuk menambahkan informasi penting seperti fokus studi, pencapaian, atau topik penelitian.",
                ),
              },
            ]}
          />
          <AdminPreviewCard
            title={t("Preview ringkas")}
            description={t("Berikut adalah pratinjau riwayat pendidikan yang akan ditampilkan.")}
            rows={[
              { icon: Building2, label: t("Institusi"), value: values.institution },
              { icon: GraduationCap, label: t("Gelar"), value: values.degree },
              { icon: FileText, label: t("Kolom"), value: values.field },
              { icon: MapPin, label: t("Lokasi"), value: values.location },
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
