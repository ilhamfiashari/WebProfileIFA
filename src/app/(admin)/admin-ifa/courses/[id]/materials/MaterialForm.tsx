"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import type { AdminCourseMaterialFile } from "@/lib/adminApi";
import {
  CalendarClock,
  Eye as EyeIcon,
  FileText,
  Hash,
  KeyRound,
  Layers,
  Paperclip,
  Target,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AdminFormLayout } from "../../../_shared/AdminFormLayout";
import { AdminPreviewCard } from "../../../_shared/AdminPreviewCard";
import { AdminTipsCard } from "../../../_shared/AdminTipsCard";

const MAX_MATERIAL_FILE_BYTES = 1 * 1024 * 1024;
const MAX_FILES_PER_UPLOAD = 10;

export type MaterialFormValues = {
  meetingNumber: string;
  phase: string;
  title: string;
  overview: string;
  objectives: string;
  topics: string;
  activity: string;
  deliverable: string;
  assessment: string;
  readingScope: string;
  references: string;
  releaseAt: string;
  published: boolean;
  accessCode: string;
  accessCodeEnabled: boolean;
};

const EMPTY: MaterialFormValues = {
  meetingNumber: "1",
  phase: "",
  title: "",
  overview: "",
  objectives: "",
  topics: "",
  activity: "",
  deliverable: "",
  assessment: "",
  readingScope: "",
  references: "",
  releaseAt: "",
  published: true,
  accessCode: "",
  accessCodeEnabled: false,
};

function formatFileSize(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const ACCESS_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

function generateAccessCode(length = 6) {
  // The alphabet has 32 characters, so `byte % 32` picks each one uniformly.
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let code = "";
  for (const byte of bytes) {
    code += ACCESS_CODE_ALPHABET[byte % ACCESS_CODE_ALPHABET.length];
  }
  return code;
}

export function MaterialForm({
  courseId,
  materialId,
  initial,
  existingFiles: initialExistingFiles,
}: {
  courseId: string;
  materialId?: string;
  initial?: Partial<MaterialFormValues>;
  existingFiles?: AdminCourseMaterialFile[];
}) {
  const t = useT();
  const router = useRouter();
  const isEdit = Boolean(materialId);
  const [values, setValues] = useState<MaterialFormValues>({ ...EMPTY, ...initial });
  const [existingFiles, setExistingFiles] = useState<AdminCourseMaterialFile[]>(
    initialExistingFiles ?? [],
  );
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [sourceMode, setSourceMode] = useState<"upload" | "link">("upload");
  const [pendingLinks, setPendingLinks] = useState<{ url: string; title: string }[]>([]);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [fileError, setFileError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof MaterialFormValues>(key: K, value: MaterialFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const backUrl = `/admin-ifa/courses/${encodeURIComponent(courseId)}/materials`;

  const totalEntries = existingFiles.length + selectedFiles.length + pendingLinks.length;

  const handleAddLink = () => {
    const url = linkUrl.trim();
    let valid = false;
    try {
      const parsed = new URL(url);
      valid = parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      valid = false;
    }
    if (!valid) {
      setFileError(t("Tautan harus diawali http:// atau https://"));
      return;
    }
    if (totalEntries >= MAX_FILES_PER_UPLOAD) {
      setFileError(t("Maksimal {n} file per materi.", { n: MAX_FILES_PER_UPLOAD }));
      return;
    }
    setFileError("");
    setPendingLinks((current) => [...current, { url, title: linkTitle.trim() }]);
    setLinkUrl("");
    setLinkTitle("");
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    if (totalEntries + files.length > MAX_FILES_PER_UPLOAD) {
      setFileError(t("Maksimal {n} file per materi.", { n: MAX_FILES_PER_UPLOAD }));
      event.target.value = "";
      return;
    }
    for (const file of files) {
      if (file.type !== "application/pdf") {
        setFileError(t("File harus berformat PDF."));
        event.target.value = "";
        return;
      }
      if (file.size > MAX_MATERIAL_FILE_BYTES) {
        setFileError(
          t('Ukuran file maksimal 1 MB (file "{name}" {v}).', {
            name: file.name,
            v: formatFileSize(file.size),
          }),
        );
        event.target.value = "";
        return;
      }
    }

    setFileError("");
    setSelectedFiles((current) => [...current, ...files]);
    event.target.value = "";
  };

  const removeSelectedFile = (index: number) => {
    setSelectedFiles((current) => current.filter((_, i) => i !== index));
  };

  const handleDeleteExistingFile = async (fileId: string) => {
    if (!materialId || !window.confirm(t("Hapus file ini?"))) return;
    setDeletingFileId(fileId);
    try {
      const response = await fetch(
        `/api/admin/course-materials/${encodeURIComponent(materialId)}/files/${encodeURIComponent(fileId)}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error();
      setExistingFiles((current) => current.filter((file) => file.id !== fileId));
      router.refresh();
    } catch {
      window.alert(t("File gagal dihapus. Coba lagi."));
    } finally {
      setDeletingFileId(null);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (values.accessCodeEnabled && !values.accessCode.trim()) {
      setError(t('Isi kode akses, atau klik "Generate", sebelum mengaktifkan token akses.'));
      return;
    }

    setSubmitting(true);
    setError("");

    const payload = {
      courseId,
      meetingNumber: Number(values.meetingNumber),
      phase: values.phase || undefined,
      title: values.title,
      overview: values.overview,
      objectives: values.objectives,
      topics: values.topics,
      activity: values.activity,
      deliverable: values.deliverable,
      assessment: values.assessment,
      readingScope: values.readingScope || undefined,
      references: values.references,
      releaseAt: values.releaseAt ? new Date(values.releaseAt).toISOString() : undefined,
      published: values.published,
      accessCodeEnabled: values.accessCodeEnabled,
      accessCode: values.accessCode,
    };

    try {
      const url = materialId
        ? `/api/admin/course-materials/${encodeURIComponent(materialId)}`
        : "/api/admin/course-materials";
      const response = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        const message = Array.isArray(data?.message) ? data.message.join(". ") : data?.message;
        throw new Error(message || t("Materi gagal disimpan"));
      }

      const savedId: string = materialId || data.id;

      for (const link of pendingLinks) {
        const linkResponse = await fetch(
          `/api/admin/course-materials/${encodeURIComponent(savedId)}/links`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: link.url, title: link.title || undefined }),
          },
        );
        if (!linkResponse.ok) {
          const linkData = await linkResponse.json().catch(() => null);
          const reason = Array.isArray(linkData?.message)
            ? linkData.message.join(". ")
            : linkData?.message;
          throw new Error(
            t("Materi tersimpan, tapi tautan gagal ditambahkan: {reason}", {
              reason: reason || t("coba lagi."),
            }),
          );
        }
      }

      if (selectedFiles.length > 0) {
        const fileFormData = new FormData();
        for (const file of selectedFiles) fileFormData.append("files", file);
        const fileResponse = await fetch(
          `/api/admin/course-materials/${encodeURIComponent(savedId)}/files`,
          { method: "POST", body: fileFormData },
        );
        if (!fileResponse.ok) {
          const fileData = await fileResponse.json().catch(() => null);
          throw new Error(
            t("Materi tersimpan, tapi file PDF gagal diunggah: {reason}", {
              reason: fileData?.message || t("coba lagi."),
            }),
          );
        }
      }

      router.push(backUrl);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Materi gagal disimpan"));
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (
      !materialId ||
      !window.confirm(
        t("Hapus materi pertemuan {meetingNumber}?", { meetingNumber: values.meetingNumber }),
      )
    )
      return;
    setDeleting(true);
    try {
      const response = await fetch(
        `/api/admin/course-materials/${encodeURIComponent(materialId)}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error();
      router.push(backUrl);
      router.refresh();
    } catch {
      setError(t("Materi gagal dihapus."));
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
              <FileText className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold text-gray-800 dark:text-white/90">
                {t("Informasi materi")}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t("Lengkapi informasi materi pertemuan dengan benar dan jelas.")}
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <div>
              <Label htmlFor="meetingNumber">{t("Pertemuan")}</Label>
              <Input
                id="meetingNumber"
                type="number"
                min="1"
                max="50"
                value={values.meetingNumber}
                onChange={(event) => set("meetingNumber", event.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="phase">{t("Fase / kelompok materi")}</Label>
              <Input
                id="phase"
                value={values.phase}
                onChange={(event) => set("phase", event.target.value)}
                placeholder={t("Contoh: Fondasi")}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="title">{t("Judul materi")}</Label>
            <Input
              id="title"
              value={values.title}
              onChange={(event) => set("title", event.target.value)}
              required
            />
          </div>
          <div>
            <Label>{t("Ringkasan")}</Label>
            <TextArea
              rows={3}
              value={values.overview}
              onChange={(value) => set("overview", value)}
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <Label>{t("Capaian pembelajaran")}</Label>
              <TextArea
                rows={8}
                value={values.objectives}
                onChange={(value) => set("objectives", value)}
                hint={t("Satu capaian per baris.")}
              />
            </div>
            <div>
              <Label>{t("Materi inti")}</Label>
              <TextArea
                rows={8}
                value={values.topics}
                onChange={(value) => set("topics", value)}
                hint={t("Satu topik per baris.")}
              />
            </div>
          </div>
          <div>
            <Label>{t("Aktivitas pembelajaran")}</Label>
            <TextArea
              rows={4}
              value={values.activity}
              onChange={(value) => set("activity", value)}
            />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <Label>{t("Luaran")}</Label>
              <TextArea
                rows={4}
                value={values.deliverable}
                onChange={(value) => set("deliverable", value)}
              />
            </div>
            <div>
              <Label>{t("Asesmen")}</Label>
              <TextArea
                rows={4}
                value={values.assessment}
                onChange={(value) => set("assessment", value)}
              />
            </div>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <Label htmlFor="readingScope">{t("Cakupan bacaan")}</Label>
              <Input
                id="readingScope"
                value={values.readingScope}
                onChange={(event) => set("readingScope", event.target.value)}
                placeholder={t("Contoh: Bab 1, hal. 1–22")}
              />
            </div>
            <div>
              <Label htmlFor="releaseAt">{t("Jadwal rilis")}</Label>
              <Input
                id="releaseAt"
                type="datetime-local"
                value={values.releaseAt}
                onChange={(event) => set("releaseAt", event.target.value)}
              />
            </div>
          </div>
          <div>
            <Label>{t("Referensi tambahan")}</Label>
            <TextArea
              rows={4}
              value={values.references}
              onChange={(value) => set("references", value)}
              hint={t(
                "Satu referensi per baris. Format yang disarankan: Judul | https://alamat-sumber",
              )}
            />
          </div>
          <div>
            <Label htmlFor="materialFile">{t("Materi (PDF atau tautan)")}</Label>

            {existingFiles.length > 0 && (
              <ul className="mb-2 flex flex-col gap-1.5">
                {existingFiles.map((file, index) => (
                  <li
                    key={file.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-800 dark:bg-white/5"
                  >
                    <a
                      href={`/courses/materials/file/${encodeURIComponent(materialId ?? "")}/${file.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="truncate text-sm font-medium text-brand-500 hover:text-brand-600"
                    >
                      {file.originalName || file.externalUrl || t("File {n}", { n: index + 1 })}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDeleteExistingFile(file.id)}
                      disabled={deletingFileId === file.id}
                      className="shrink-0 text-sm font-medium text-error-500 hover:text-error-600 disabled:opacity-50"
                    >
                      {t("Hapus file")}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {selectedFiles.length > 0 && (
              <ul className="mb-2 flex flex-col gap-1.5">
                {selectedFiles.map((file, index) => (
                  <li
                    key={`${file.name}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-800"
                  >
                    <span className="truncate text-sm text-gray-700 dark:text-gray-300">
                      {file.name} ({formatFileSize(file.size)})
                    </span>
                    <button
                      type="button"
                      onClick={() => removeSelectedFile(index)}
                      className="shrink-0 text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                    >
                      {t("Batal")}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {pendingLinks.length > 0 && (
              <ul className="mb-2 flex flex-col gap-1.5">
                {pendingLinks.map((link, index) => (
                  <li
                    key={`${link.url}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-800"
                  >
                    <span className="truncate text-sm text-gray-700 dark:text-gray-300">
                      {link.title ? `${link.title} — ${link.url}` : link.url}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingLinks((current) => current.filter((_, i) => i !== index))
                      }
                      className="shrink-0 text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                    >
                      {t("Batal")}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mb-2 inline-flex rounded-lg border border-gray-200 p-0.5 dark:border-gray-800">
              {(["upload", "link"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setSourceMode(mode);
                    setFileError("");
                  }}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    sourceMode === mode
                      ? "bg-brand-500 text-white"
                      : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  }`}
                >
                  {mode === "upload" ? t("Unggah file") : t("Pakai tautan")}
                </button>
              ))}
            </div>

            {sourceMode === "link" && totalEntries < MAX_FILES_PER_UPLOAD && (
              <div className="flex flex-col gap-2">
                <Input
                  id="materialLink"
                  type="url"
                  value={linkUrl}
                  onChange={(event) => setLinkUrl(event.target.value)}
                  placeholder={t("https://drive.google.com/…")}
                />
                <div className="flex gap-2">
                  <Input
                    value={linkTitle}
                    onChange={(event) => setLinkTitle(event.target.value)}
                    placeholder={t("Judul tautan (opsional)")}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={handleAddLink}>
                    {t("Tambah tautan")}
                  </Button>
                </div>
              </div>
            )}

            {sourceMode === "upload" && totalEntries < MAX_FILES_PER_UPLOAD && (
              <input
                ref={fileInputRef}
                id="materialFile"
                type="file"
                accept="application/pdf"
                multiple
                onChange={handleFileChange}
                className="block w-full rounded-lg border border-gray-200 text-sm text-gray-500 file:mr-4 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-brand-500 hover:file:bg-brand-100 dark:border-gray-800 dark:text-gray-400 dark:file:bg-brand-500/10 dark:file:text-brand-400"
              />
            )}

            {fileError ? (
              <p className="mt-1 text-sm text-error-500">{fileError}</p>
            ) : (
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {sourceMode === "link"
                  ? t(
                      "Tautan ke dokumen di luar (misal Google Drive). Mahasiswa dialihkan ke tautan ini.",
                    )
                  : t("Bisa unggah beberapa file sekaligus. Setiap file PDF maksimal 1 MB.")}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-gray-200 p-4 dark:border-gray-800">
            <Switch
              key={`access-${materialId || "new"}`}
              label={values.accessCodeEnabled ? t("Wajib token akses") : t("Tanpa token akses")}
              defaultChecked={values.accessCodeEnabled}
              onChange={(checked) => set("accessCodeEnabled", checked)}
            />
            {values.accessCodeEnabled && (
              <div className="mt-3">
                <Label htmlFor="accessCode">{t("Kode akses")}</Label>
                <div className="flex gap-2">
                  <Input
                    id="accessCode"
                    value={values.accessCode}
                    onChange={(event) => set("accessCode", event.target.value.toUpperCase())}
                    placeholder={t("Contoh: DTD2026")}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => set("accessCode", generateAccessCode())}
                  >
                    {t("Generate")}
                  </Button>
                </div>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  {t(
                    "Mahasiswa harus memasukkan kode ini sekali sebelum bisa mengunduh materi. Bagikan kode ini secara manual (misal saat kelas berlangsung).",
                  )}
                </p>
              </div>
            )}
          </div>

          <Switch
            key={materialId || "new"}
            label={values.published ? t("Ditampilkan") : t("Disembunyikan")}
            defaultChecked={values.published}
            onChange={(checked) => set("published", checked)}
          />

          {error && <Alert variant="error" title={t("Materi belum tersimpan")} message={error} />}

          <div className="flex items-center justify-between gap-3">
            <div className="flex gap-3">
              <Button type="submit" size="sm" loading={submitting}>
                {isEdit ? t("Simpan perubahan") : t("Tambah materi")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => router.push(backUrl)}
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
            title={t("Panduan pengisian")}
            description={t("Beberapa tips untuk mengisi materi pertemuan dengan baik.")}
            items={[
              {
                icon: Hash,
                title: t("Nomor pertemuan & fase"),
                text: t(
                  "Urutkan sesuai RPS. Isi fase bila kurikulum program studi menggunakan pengelompokan bertahap.",
                ),
              },
              {
                icon: FileText,
                title: t("Judul & ringkasan yang jelas"),
                text: t("Tulis judul singkat dan ringkasan 1-2 kalimat gambaran pertemuan ini."),
              },
              {
                icon: Target,
                title: t("Capaian & materi inti"),
                text: t("Satu poin per baris agar rapi ditampilkan sebagai daftar ke mahasiswa."),
              },
              {
                icon: Paperclip,
                title: t("Unggah file atau tautan"),
                text: t(
                  "PDF maksimal 1 MB per file. Untuk file lebih besar, gunakan tautan eksternal (misal Google Drive).",
                ),
              },
              {
                icon: KeyRound,
                title: t("Token akses bersifat opsional"),
                text: t(
                  "Aktifkan hanya bila ingin membatasi akses materi, lalu bagikan kodenya secara manual.",
                ),
              },
              {
                icon: CalendarClock,
                title: t("Jadwal rilis bersifat opsional"),
                text: t("Materi baru terlihat oleh mahasiswa setelah waktu rilis tercapai."),
              },
            ]}
          />
          <AdminPreviewCard
            title={t("Preview ringkas")}
            description={t("Berikut adalah pratinjau materi yang akan ditampilkan.")}
            rows={[
              { icon: Hash, label: t("Pertemuan"), value: values.meetingNumber },
              { icon: FileText, label: t("Judul"), value: values.title },
              { icon: Layers, label: t("Fase"), value: values.phase },
              {
                icon: Paperclip,
                label: t("File / tautan"),
                value: totalEntries > 0 ? t("{n} file", { n: totalEntries }) : "",
              },
              {
                icon: KeyRound,
                label: t("Token akses"),
                value: values.accessCodeEnabled ? t("Aktif") : t("Nonaktif"),
              },
              {
                icon: EyeIcon,
                label: t("Status"),
                value: values.published ? t("Ditampilkan") : t("Disembunyikan"),
              },
            ]}
          />
        </>
      }
    />
  );
}
