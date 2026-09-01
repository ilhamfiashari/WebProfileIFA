"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useRouter } from "next/navigation";
import { useState } from "react";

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
};

export function MaterialForm({
  courseId,
  materialId,
  initial,
}: {
  courseId: string;
  materialId?: string;
  initial?: Partial<MaterialFormValues>;
}) {
  const router = useRouter();
  const isEdit = Boolean(materialId);
  const [values, setValues] = useState<MaterialFormValues>({ ...EMPTY, ...initial });
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const set = <K extends keyof MaterialFormValues>(key: K, value: MaterialFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const backUrl = `/admin-ifa/courses/${encodeURIComponent(courseId)}/materials`;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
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
      materialUrl: values.materialUrl || undefined,
      releaseAt: values.releaseAt ? new Date(values.releaseAt).toISOString() : undefined,
      published: values.published,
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
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        const message = Array.isArray(data?.message) ? data.message.join(". ") : data?.message;
        throw new Error(message || "Materi gagal disimpan");
      }
      router.push(backUrl);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Materi gagal disimpan");
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!materialId || !window.confirm(`Hapus materi pertemuan ${values.meetingNumber}?`)) return;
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
      setError("Materi gagal dihapus.");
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
          <Label htmlFor="meetingNumber">Pertemuan</Label>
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
          <Label htmlFor="phase">Fase / kelompok materi</Label>
          <Input
            id="phase"
            value={values.phase}
            onChange={(event) => set("phase", event.target.value)}
            placeholder="Contoh: Fondasi"
          />
        </div>
      </div>
      <div>
        <Label htmlFor="title">Judul materi</Label>
        <Input
          id="title"
          value={values.title}
          onChange={(event) => set("title", event.target.value)}
          required
        />
      </div>
      <div>
        <Label>Ringkasan</Label>
        <TextArea rows={3} value={values.overview} onChange={(value) => set("overview", value)} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <Label>Capaian pembelajaran</Label>
          <TextArea
            rows={8}
            value={values.objectives}
            onChange={(value) => set("objectives", value)}
            hint="Satu capaian per baris."
          />
        </div>
        <div>
          <Label>Materi inti</Label>
          <TextArea
            rows={8}
            value={values.topics}
            onChange={(value) => set("topics", value)}
            hint="Satu topik per baris."
          />
        </div>
      </div>
      <div>
        <Label>Aktivitas pembelajaran</Label>
        <TextArea rows={4} value={values.activity} onChange={(value) => set("activity", value)} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <Label>Luaran</Label>
          <TextArea
            rows={4}
            value={values.deliverable}
            onChange={(value) => set("deliverable", value)}
          />
        </div>
        <div>
          <Label>Asesmen</Label>
          <TextArea
            rows={4}
            value={values.assessment}
            onChange={(value) => set("assessment", value)}
          />
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <Label htmlFor="readingScope">Cakupan bacaan</Label>
          <Input
            id="readingScope"
            value={values.readingScope}
            onChange={(event) => set("readingScope", event.target.value)}
            placeholder="Contoh: Bab 1, hal. 1–22"
          />
        </div>
        <div>
          <Label htmlFor="releaseAt">Jadwal rilis</Label>
          <Input
            id="releaseAt"
            type="datetime-local"
            value={values.releaseAt}
            onChange={(event) => set("releaseAt", event.target.value)}
          />
        </div>
      </div>
      <div>
        <Label>Referensi tambahan</Label>
        <TextArea
          rows={4}
          value={values.references}
          onChange={(value) => set("references", value)}
          hint="Satu referensi per baris. Format yang disarankan: Judul | https://alamat-sumber"
        />
      </div>
      <div>
        <Label htmlFor="materialUrl">Tautan materi / file</Label>
        <Input
          id="materialUrl"
          value={values.materialUrl}
          onChange={(event) => set("materialUrl", event.target.value)}
          placeholder="https://... atau /courses/.../slide"
          hint="Gunakan HTTPS untuk sumber eksternal atau path yang diawali /."
        />
      </div>

      <Switch
        key={materialId || "new"}
        label={values.published ? "Ditampilkan" : "Disembunyikan"}
        defaultChecked={values.published}
        onChange={(checked) => set("published", checked)}
      />

      {error && <Alert variant="error" title="Materi belum tersimpan" message={error} />}

      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-3">
          <Button type="submit" size="sm" loading={submitting}>
            {isEdit ? "Simpan perubahan" : "Tambah materi"}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => router.push(backUrl)}>
            Batal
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
            Hapus
          </Button>
        )}
      </div>
    </form>
  );
}
