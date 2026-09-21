"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

const MAX_MATERIAL_FILE_BYTES = 3 * 1024 * 1024;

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
  materialUrl: string;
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
  materialUrl: "",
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
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += ACCESS_CODE_ALPHABET[Math.floor(Math.random() * ACCESS_CODE_ALPHABET.length)];
  }
  return code;
}

export function MaterialForm({
  courseId,
  materialId,
  initial,
}: {
  courseId: string;
  materialId?: string;
  initial?: Partial<MaterialFormValues>;
}) {
  const t = useT();
  const router = useRouter();
  const isEdit = Boolean(materialId);
  const [values, setValues] = useState<MaterialFormValues>({ ...EMPTY, ...initial });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const [fileError, setFileError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof MaterialFormValues>(key: K, value: MaterialFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const backUrl = `/admin-ifa/courses/${encodeURIComponent(courseId)}/materials`;
  const hasExistingFile = Boolean(values.materialUrl) && !removeExistingFile;

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      setFileError(t("File harus berformat PDF."));
      event.target.value = "";
      return;
    }
    if (file.size > MAX_MATERIAL_FILE_BYTES) {
      setFileError(
        t("Ukuran file maksimal 3 MB (file ini {v}).", { v: formatFileSize(file.size) }),
      );
      event.target.value = "";
      return;
    }

    setFileError("");
    setSelectedFile(file);
    setRemoveExistingFile(false);
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setFileError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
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

      if (selectedFile) {
        const fileFormData = new FormData();
        fileFormData.append("file", selectedFile);
        const fileResponse = await fetch(
          `/api/admin/course-materials/${encodeURIComponent(savedId)}/file`,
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
      } else if (removeExistingFile) {
        await fetch(`/api/admin/course-materials/${encodeURIComponent(savedId)}/file`, {
          method: "DELETE",
        });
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
    <form
      onSubmit={handleSubmit}
      className="flex w-full max-w-4xl flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3"
    >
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
        <TextArea rows={3} value={values.overview} onChange={(value) => set("overview", value)} />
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
        <TextArea rows={4} value={values.activity} onChange={(value) => set("activity", value)} />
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
        <Label htmlFor="materialFile">{t("Materi (PDF)")}</Label>

        {hasExistingFile && !selectedFile && (
          <div className="mb-2 flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-800 dark:bg-white/5">
            <a
              href={values.materialUrl}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-brand-500 hover:text-brand-600"
            >
              {t("Lihat file yang sudah diunggah")}
            </a>
            <button
              type="button"
              onClick={() => setRemoveExistingFile(true)}
              className="text-sm font-medium text-error-500 hover:text-error-600"
            >
              {t("Hapus file")}
            </button>
          </div>
        )}

        {removeExistingFile && !selectedFile && (
          <div className="mb-2 flex items-center justify-between gap-3 rounded-lg border border-dashed border-error-300 bg-error-50 px-3 py-2 text-sm text-error-600 dark:border-error-800 dark:bg-error-500/10">
            <span>{t("File akan dihapus saat disimpan.")}</span>
            <button
              type="button"
              onClick={() => setRemoveExistingFile(false)}
              className="font-medium underline"
            >
              {t("Batalkan")}
            </button>
          </div>
        )}

        {selectedFile ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-800">
            <span className="truncate text-sm text-gray-700 dark:text-gray-300">
              {selectedFile.name} ({formatFileSize(selectedFile.size)})
            </span>
            <button
              type="button"
              onClick={clearSelectedFile}
              className="shrink-0 text-sm font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              {t("Batal")}
            </button>
          </div>
        ) : (
          <input
            ref={fileInputRef}
            id="materialFile"
            type="file"
            accept="application/pdf"
            onChange={handleFileChange}
            className="block w-full rounded-lg border border-gray-200 text-sm text-gray-500 file:mr-4 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-brand-500 hover:file:bg-brand-100 dark:border-gray-800 dark:text-gray-400 dark:file:bg-brand-500/10 dark:file:text-brand-400"
          />
        )}

        {fileError ? (
          <p className="mt-1 text-sm text-error-500">{fileError}</p>
        ) : (
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t("File PDF, maksimal 3 MB.")}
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
          <Button type="button" variant="outline" size="sm" onClick={() => router.push(backUrl)}>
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
  );
}
