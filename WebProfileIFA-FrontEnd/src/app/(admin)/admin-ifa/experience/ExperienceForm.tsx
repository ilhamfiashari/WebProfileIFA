"use client";

import ImageUploadField from "@/components/form/ImageUploadField";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { Briefcase, Building2, Calendar, Eye as EyeIcon, Link as LinkIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminFormLayout } from "../_shared/AdminFormLayout";
import { AdminPreviewCard } from "../_shared/AdminPreviewCard";
import { AdminTipsCard } from "../_shared/AdminTipsCard";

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
      const url = isEdit
        ? `/api/admin/experience/${encodeURIComponent(id!)}`
        : `/api/admin/experience`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Failed to save"));
      }

      router.push("/admin-ifa/experience");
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
        t('Delete "{position}"? This cannot be undone.', { position: values.position }),
      )
    )
      return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/experience/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.push("/admin-ifa/experience");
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
              <Briefcase className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold text-gray-800 dark:text-white/90">
                {t("Informasi pengalaman")}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("Lengkapi informasi berikut dengan detail yang relevan dan akurat.")}
              </p>
            </div>
          </div>

          <div>
            <Label htmlFor="position">{t("Position")}</Label>
            <Input
              id="position"
              value={values.position}
              onChange={(e) => set("position", e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="company">{t("Company / Institution")}</Label>
            <Input
              id="company"
              value={values.company}
              onChange={(e) => set("company", e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="location">{t("Location")}</Label>
            <Input
              id="location"
              value={values.location}
              onChange={(e) => set("location", e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="startDate">{t("Start date")}</Label>
              <Input
                id="startDate"
                type="date"
                value={values.startDate}
                onChange={(e) => set("startDate", e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="endDate">{t("End date")}</Label>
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
            label={values.isPresent ? t("Currently ongoing (Present)") : t("Has an end date")}
            defaultChecked={values.isPresent}
            onChange={(checked) => set("isPresent", checked)}
          />
          <div>
            <Label htmlFor="description">{t("Role summary (one bullet per line)")}</Label>
            <TextArea
              rows={4}
              value={values.description}
              onChange={(value) => set("description", value)}
            />
          </div>
          <div>
            <Label htmlFor="achievements">{t("Achievements (one bullet per line)")}</Label>
            <TextArea
              rows={4}
              value={values.achievements}
              onChange={(value) => set("achievements", value)}
            />
          </div>
          <div>
            <Label htmlFor="skills">{t("Skills (one per line)")}</Label>
            <TextArea rows={3} value={values.skills} onChange={(value) => set("skills", value)} />
          </div>
          <div>
            <Label htmlFor="companyUrl">{t("Company URL (optional)")}</Label>
            <Input
              id="companyUrl"
              placeholder={t("https://…")}
              value={values.companyUrl}
              onChange={(e) => set("companyUrl", e.target.value)}
            />
          </div>
          <ImageUploadField
            id="logo"
            label={t("Logo (optional)")}
            value={values.logo}
            onChange={(url) => set("logo", url)}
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
                onClick={() => router.push("/admin-ifa/experience")}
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
            description={t("Beberapa tips untuk membantu Anda mengisi informasi pengalaman.")}
            items={[
              {
                icon: Briefcase,
                title: t("Gunakan judul posisi yang jelas"),
                text: t(
                  'Tuliskan posisi atau peran Anda dengan spesifik dan mudah dipahami, misalnya "Frontend Developer" atau "Ketua Divisi".',
                ),
              },
              {
                icon: Calendar,
                title: t("Tulis pencapaian yang terukur"),
                text: t(
                  "Sebutkan hasil atau dampak nyata dari pekerjaan Anda, misalnya peningkatan persentase, jumlah pengguna, atau penghargaan yang diraih.",
                ),
              },
              {
                icon: Building2,
                title: t("Sertakan skill yang relevan"),
                text: t(
                  "Tuliskan skill sesuai dengan peran dan bidang Anda. Gunakan satu skill per baris agar mudah dibaca.",
                ),
              },
              {
                icon: LinkIcon,
                title: t("Tambahkan link atau logo perusahaan"),
                text: t(
                  "Jika tersedia, sertakan link ke website perusahaan dan unggah logo untuk memperkaya tampilan di website.",
                ),
              },
            ]}
          />
          <AdminPreviewCard
            title={t("Preview ringkas")}
            description={t("Berikut adalah contoh tampilan pengalaman di website.")}
            rows={[
              { icon: Briefcase, label: t("Posisi"), value: values.position },
              { icon: Building2, label: t("Perusahaan"), value: values.company },
              { icon: Calendar, label: t("Lokasi"), value: values.location },
              {
                icon: Calendar,
                label: t("Periode"),
                value:
                  values.startDate || values.endDate || values.isPresent
                    ? `${values.startDate || "-"} – ${values.isPresent ? t("Sekarang") : values.endDate || "-"}`
                    : "",
              },
              {
                icon: EyeIcon,
                label: t("Status"),
                value: values.published ? t("Diterbitkan") : t("Draft"),
              },
            ]}
          />
        </>
      }
    />
  );
}
