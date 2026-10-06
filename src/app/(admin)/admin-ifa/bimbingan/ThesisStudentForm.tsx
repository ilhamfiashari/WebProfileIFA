"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import {
  BookOpen,
  Calendar,
  FileText,
  GraduationCap,
  IdCard,
  Mail,
  Phone,
  User,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminFormLayout } from "../_shared/AdminFormLayout";
import { AdminPreviewCard } from "../_shared/AdminPreviewCard";
import { AdminTipsCard } from "../_shared/AdminTipsCard";

type Status = "Berjalan" | "Selesai" | "Berhenti";
type Scheme = "Reguler" | "Capstone" | "Teknologi Tepat Guna";
type Values = {
  nim: string;
  name: string;
  email: string;
  phone: string;
  thesisTitle: string;
  scheme: Scheme;
  status: Status;
  notes: string;
  proposalSeminarDone: boolean;
  proposalSeminarDate: string;
  finalExamDone: boolean;
  finalExamDate: string;
};

const EMPTY: Values = {
  nim: "",
  name: "",
  email: "",
  phone: "",
  thesisTitle: "",
  scheme: "Reguler",
  status: "Berjalan",
  notes: "",
  proposalSeminarDone: false,
  proposalSeminarDate: "",
  finalExamDone: false,
  finalExamDate: "",
};

export function ThesisStudentForm({ id, initial }: { id?: string; initial?: Partial<Values> }) {
  const t = useT();
  const router = useRouter();
  const isEdit = Boolean(id);
  const [values, setValues] = useState<Values>({ ...EMPTY, ...initial });
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const set = <K extends keyof Values>(key: K, value: Values[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    const payload = {
      // NIM is immutable once a student exists — only sent when creating.
      nim: isEdit ? undefined : values.nim,
      name: values.name || undefined,
      email: values.email || undefined,
      phone: values.phone || undefined,
      thesisTitle: values.thesisTitle || undefined,
      scheme: values.scheme,
      status: values.status,
      notes: values.notes || undefined,
      proposalSeminarDone: values.proposalSeminarDone,
      proposalSeminarDate: values.proposalSeminarDone
        ? values.proposalSeminarDate || undefined
        : "",
      finalExamDone: values.finalExamDone,
      finalExamDate: values.finalExamDone ? values.finalExamDate || undefined : "",
    };

    try {
      const url = id
        ? `/api/admin/thesis-students/${encodeURIComponent(id)}`
        : "/api/admin/thesis-students";
      const response = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(t(data?.message || "Data gagal disimpan"));
      }
      router.push("/admin-ifa/bimbingan/mahasiswa");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Data gagal disimpan"));
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!id || !window.confirm(t('Hapus data mahasiswa "{v}"?', { v: values.name || values.nim })))
      return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/admin/thesis-students/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error();
      router.push("/admin-ifa/bimbingan/mahasiswa");
      router.refresh();
    } catch {
      setError(t("Data gagal dihapus."));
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
                {t("Informasi mahasiswa bimbingan")}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("Lengkapi informasi berikut dengan detail yang relevan dan akurat.")}
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="nim">{t("NIM")}</Label>
              <Input
                id="nim"
                value={values.nim}
                onChange={(event) => set("nim", event.target.value.replace(/\D/g, ""))}
                disabled={isEdit}
                hint={
                  isEdit ? t("NIM tidak dapat diubah setelah dibuat.") : t("Harus berupa angka")
                }
                required
              />
            </div>
            <div>
              <Label htmlFor="status">{t("Status")}</Label>
              <select
                id="status"
                value={values.status}
                onChange={(event) => set("status", event.target.value as Status)}
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="Berjalan">{t("Berjalan")}</option>
                <option value="Selesai">{t("Selesai")}</option>
                <option value="Berhenti">{t("Berhenti")}</option>
              </select>
            </div>
          </div>
          <div>
            <Label htmlFor="name">{t("Nama (opsional)")}</Label>
            <Input
              id="name"
              value={values.name}
              onChange={(event) => set("name", event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="email">
              {t("Email (opsional — kosongkan, akan terisi otomatis saat login pertama)")}
            </Label>
            <Input
              id="email"
              type="email"
              value={values.email}
              onChange={(event) => set("email", event.target.value)}
              placeholder={t("nama.NIM@student.itera.ac.id")}
              hint={t(
                "Kalau kosong, email mahasiswa yang mengandung NIM ini akan tertaut otomatis saat mereka login pertama kali.",
              )}
            />
          </div>
          <div>
            <Label htmlFor="phone">{t("No HP (opsional)")}</Label>
            <Input
              id="phone"
              type="tel"
              value={values.phone}
              onChange={(event) => set("phone", event.target.value)}
              placeholder="081234567890"
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="thesisTitle">{t("Judul TA (opsional)")}</Label>
              <Input
                id="thesisTitle"
                value={values.thesisTitle}
                onChange={(event) => set("thesisTitle", event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="scheme">{t("Skema")}</Label>
              <select
                id="scheme"
                value={values.scheme}
                onChange={(event) => set("scheme", event.target.value as Scheme)}
                className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="Reguler">{t("Reguler")}</option>
                <option value="Capstone">{t("Capstone")}</option>
                <option value="Teknologi Tepat Guna">{t("Teknologi Tepat Guna")}</option>
              </select>
            </div>
          </div>
          <div className="grid gap-5 rounded-lg border border-gray-200 p-4 dark:border-gray-800 sm:grid-cols-2">
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={values.proposalSeminarDone}
                  onChange={(event) => set("proposalSeminarDone", event.target.checked)}
                />
                {t("Seminar Proposal selesai")}
              </label>
              {values.proposalSeminarDone && (
                <input
                  type="date"
                  value={values.proposalSeminarDate}
                  onChange={(event) => set("proposalSeminarDate", event.target.value)}
                  className="mt-2 h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                />
              )}
            </div>
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={values.finalExamDone}
                  onChange={(event) => set("finalExamDone", event.target.checked)}
                />
                {t("Sidang / Ujian Akhir selesai")}
              </label>
              {values.finalExamDone && (
                <input
                  type="date"
                  value={values.finalExamDate}
                  onChange={(event) => set("finalExamDate", event.target.value)}
                  className="mt-2 h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                />
              )}
            </div>
          </div>
          <div>
            <Label htmlFor="notes">{t("Catatan (opsional)")}</Label>
            <TextArea
              value={values.notes}
              onChange={(value) => set("notes", value)}
              rows={4}
              placeholder={t("Catatan progres bimbingan...")}
            />
          </div>

          {error && <Alert variant="error" title={t("Gagal menyimpan")} message={error} />}

          <div className="flex items-center justify-between gap-3">
            <div className="flex gap-3">
              <Button type="submit" size="sm" loading={submitting}>
                {isEdit ? t("Simpan perubahan") : t("Tambah mahasiswa")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => router.push("/admin-ifa/bimbingan/mahasiswa")}
              >
                {t("Batal")}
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
                {t("Hapus")}
              </Button>
            )}
          </div>
        </form>
      }
      aside={
        <>
          <AdminTipsCard
            title={t("Tips pengisian")}
            items={[
              {
                text: t(
                  "NIM hanya bisa diisi saat menambah mahasiswa baru dan tidak bisa diubah setelahnya.",
                ),
              },
              {
                text: t(
                  "Kosongkan email agar tertaut otomatis ke akun mahasiswa yang login dengan NIM ini.",
                ),
              },
              { text: t("Pilih skema Capstone jika mahasiswa mengundang rekan satu tim.") },
              { text: t("Tandai seminar proposal dan sidang akhir begitu keduanya selesai.") },
            ]}
          />
          <AdminPreviewCard
            title={t("Preview ringkas")}
            description={t("Berikut adalah gambaran data mahasiswa bimbingan ini.")}
            rows={[
              { icon: IdCard, label: t("NIM"), value: values.nim },
              { icon: User, label: t("Nama"), value: values.name },
              { icon: Mail, label: t("Email"), value: values.email },
              { icon: Phone, label: t("No HP"), value: values.phone },
              { icon: BookOpen, label: t("Judul TA"), value: values.thesisTitle },
              { icon: GraduationCap, label: t("Skema"), value: t(values.scheme) },
              { icon: FileText, label: t("Status"), value: t(values.status) },
              {
                icon: Calendar,
                label: t("Seminar Proposal"),
                value: values.proposalSeminarDone ? values.proposalSeminarDate || t("Selesai") : "",
              },
              {
                icon: Calendar,
                label: t("Sidang / Ujian Akhir"),
                value: values.finalExamDone ? values.finalExamDate || t("Selesai") : "",
              },
            ]}
          />
        </>
      }
    />
  );
}
