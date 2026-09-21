"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";

type StudentOption = { id: string; nim: string; name: string | null; hasEmail: boolean };

const MAX_TITLE = 150;
const MAX_BODY = 5000;

export function AnnouncementComposer({ students }: { students: StudentOption[] }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [audience, setAudience] = useState<"all" | "selected">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentNotice, setSentNotice] = useState("");

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return students;
    return students.filter(
      (student) =>
        student.nim.toLowerCase().includes(term) ||
        (student.name ?? "").toLowerCase().includes(term),
    );
  }, [students, search]);

  const recipientCount = audience === "all" ? students.length : selected.size;

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectVisible = () =>
    setSelected((current) => new Set([...current, ...visible.map((student) => student.id)]));

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSentNotice("");
    if (recipientCount === 0) {
      setError("Pilih minimal satu mahasiswa.");
      return;
    }
    const label = audience === "all" ? "semua mahasiswa bimbingan aktif" : "mahasiswa terpilih";
    if (
      !window.confirm(
        `Kirim pengumuman "${title.trim()}" ke ${recipientCount} mahasiswa (${label}) lewat email?\n\nPengumuman yang sudah dikirim tidak bisa ditarik dari email.`,
      )
    ) {
      return;
    }

    setSending(true);
    try {
      const res = await fetch("/api/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          body,
          urgent,
          audience,
          ...(audience === "selected" ? { studentIds: [...selected] } : {}),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const message = Array.isArray(data?.message) ? data.message.join(" ") : data?.message;
        throw new Error(message || "Gagal mengirim pengumuman.");
      }
      setTitle("");
      setBody("");
      setUrgent(false);
      setSelected(new Set());
      setSentNotice(
        `Pengumuman sedang dikirim ke ${recipientCount} mahasiswa. Status pengiriman ada di riwayat di bawah.`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim pengumuman.");
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      onSubmit={send}
      className="flex w-full max-w-3xl flex-col gap-5 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3"
    >
      <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">Buat pengumuman</h2>

      {error && <Alert variant="error" title="Gagal" message={error} />}
      {sentNotice && <Alert variant="success" title="Terkirim" message={sentNotice} />}

      <div>
        <Label htmlFor="announcement-title">Judul</Label>
        <Input
          id="announcement-title"
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, MAX_TITLE))}
          placeholder="Contoh: Bimbingan hari Jumat dipindah ke Kamis"
          required
        />
      </div>

      <div>
        <Label htmlFor="announcement-body">Isi pengumuman</Label>
        <TextArea
          id="announcement-body"
          rows={6}
          value={body}
          onChange={(value) => setBody(value.slice(0, MAX_BODY))}
          placeholder="Tulis informasi untuk mahasiswa. Tiap baris menjadi satu paragraf di email."
          hint={`${body.length}/${MAX_BODY} karakter`}
        />
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-3 dark:border-gray-700">
        <input
          type="checkbox"
          checked={urgent}
          onChange={(e) => setUrgent(e.target.checked)}
          className="mt-1 h-4 w-4"
        />
        <span>
          <span className="block text-sm font-medium text-gray-800 dark:text-white/90">
            Tandai penting (urgent)
          </span>
          <span className="block text-xs text-gray-500 dark:text-gray-400">
            Subjek email diawali [PENTING] dan dikirim juga ke mahasiswa yang menonaktifkan
            notifikasi email di pengaturan mereka.
          </span>
        </span>
      </label>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium text-gray-700 dark:text-gray-400">
          Penerima
        </legend>
        <div className="flex flex-wrap gap-3">
          {(
            [
              ["all", `Semua mahasiswa bimbingan aktif (${students.length})`],
              ["selected", "Pilih mahasiswa tertentu"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                audience === value
                  ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                  : "border-gray-200 text-gray-700 dark:border-gray-700 dark:text-gray-300"
              }`}
            >
              <input
                type="radio"
                name="audience"
                checked={audience === value}
                onChange={() => setAudience(value)}
              />
              {label}
            </label>
          ))}
        </div>

        {audience === "selected" && (
          <div className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3 dark:border-gray-700">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-48 flex-1">
                <Input
                  placeholder="Cari nama atau NIM…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Button type="button" size="sm" variant="outline" onClick={selectVisible}>
                Pilih semua yang tampil
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setSelected(new Set())}
              >
                Kosongkan
              </Button>
            </div>
            <ul className="max-h-64 divide-y divide-gray-100 overflow-y-auto dark:divide-gray-800">
              {visible.length === 0 && (
                <li className="py-3 text-sm text-gray-500">Tidak ada mahasiswa yang cocok.</li>
              )}
              {visible.map((student) => (
                <li key={student.id}>
                  <label className="flex cursor-pointer items-center gap-3 py-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selected.has(student.id)}
                      onChange={() => toggle(student.id)}
                      className="h-4 w-4"
                    />
                    <span className="min-w-0 flex-1 truncate text-gray-800 dark:text-white/90">
                      {student.name || "(tanpa nama)"}{" "}
                      <span className="text-gray-500">· {student.nim}</span>
                    </span>
                    {!student.hasEmail && (
                      <span className="text-xs text-warning-600">belum ada email</span>
                    )}
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Akan dikirim ke <strong>{recipientCount}</strong> mahasiswa.
        </p>
      </fieldset>

      <div>
        <Button
          type="submit"
          size="sm"
          loading={sending}
          disabled={!title.trim() || !body.trim() || recipientCount === 0}
        >
          Kirim pengumuman
        </Button>
      </div>
    </form>
  );
}
