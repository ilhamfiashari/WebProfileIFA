"use client";

import ImageUploadField from "@/components/form/ImageUploadField";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import {
  Award,
  Building2,
  Calendar,
  Eye as EyeIcon,
  Image as ImageIcon,
  Link as LinkIcon,
  ListOrdered,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminFormLayout } from "../_shared/AdminFormLayout";
import { AdminPreviewCard } from "../_shared/AdminPreviewCard";
import { AdminTipsCard } from "../_shared/AdminTipsCard";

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
        throw new Error(t(data?.message || "Failed to save"));
      }

      router.push("/admin-ifa/certifications");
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
      const res = await fetch(`/api/admin/certifications/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.push("/admin-ifa/certifications");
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
              <Award className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold text-gray-800 dark:text-white/90">
                {t("Informasi sertifikasi")}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("Lengkapi informasi berikut dengan detail yang relevan dan akurat.")}
              </p>
            </div>
          </div>

          <div>
            <Label htmlFor="name">{t("Certification name")}</Label>
            <Input
              id="name"
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="issuer">{t("Issuer")}</Label>
            <Input
              id="issuer"
              value={values.issuer}
              onChange={(e) => set("issuer", e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="issueDate">{t("Issue date")}</Label>
            <Input
              id="issueDate"
              placeholder={t("e.g. 2024 or January 2024")}
              value={values.issueDate}
              onChange={(e) => set("issueDate", e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="credentialUrl">{t("Credential URL (optional)")}</Label>
            <Input
              id="credentialUrl"
              placeholder={t("https://…")}
              value={values.credentialUrl}
              onChange={(e) => set("credentialUrl", e.target.value)}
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
                onClick={() => router.push("/admin-ifa/certifications")}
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
            description={t(
              "Ikuti panduan berikut agar data sertifikasi mudah ditemukan dan terlihat profesional.",
            )}
            items={[
              {
                icon: Award,
                title: t("Gunakan nama sertifikasi yang resmi"),
                text: t("Tuliskan nama sertifikasi sesuai dengan yang tertera pada dokumen resmi."),
              },
              {
                icon: Building2,
                title: t("Isi penerbit dengan benar"),
                text: t("Cantumkan nama lembaga atau organisasi penerbit sertifikasi."),
              },
              {
                icon: Calendar,
                title: t("Gunakan tanggal yang jelas"),
                text: t("Tulis tahun atau bulan dan tahun sesuai dengan dokumen sertifikasi."),
              },
              {
                icon: LinkIcon,
                title: t("Tambahkan URL kredensial (jika ada)"),
                text: t(
                  "Masukkan tautan verifikasi yang valid agar pengunjung dapat memeriksa keaslian sertifikasi.",
                ),
              },
              {
                icon: ImageIcon,
                title: t("Unggah gambar yang representatif"),
                text: t(
                  "Gunakan logo atau gambar sertifikasi dengan kualitas baik (format PNG/JPG, maksimal 1 MB).",
                ),
              },
            ]}
          />
          <AdminPreviewCard
            title={t("Preview ringkas")}
            description={t("Berikut adalah contoh tampilan sertifikasi ini di website.")}
            rows={[
              { icon: Award, label: t("Nama sertifikasi"), value: values.name },
              { icon: Building2, label: t("Penerbit"), value: values.issuer },
              { icon: Calendar, label: t("Tanggal terbit"), value: values.issueDate },
              { icon: LinkIcon, label: t("Tautan kredensial"), value: values.credentialUrl },
              {
                icon: EyeIcon,
                label: t("Status"),
                value: values.published ? t("Diterbitkan") : t("Draft"),
              },
              { icon: ListOrdered, label: t("Urutan tampil"), value: values.order },
            ]}
          />
        </>
      }
    />
  );
}
