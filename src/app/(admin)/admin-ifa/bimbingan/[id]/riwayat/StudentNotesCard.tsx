"use client";

import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import TextArea from "@/components/form/input/TextArea";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function StudentNotesCard({
  studentId,
  notes,
}: { studentId: string; notes: string | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(notes || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/thesis-students/${encodeURIComponent(studentId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: value.trim() }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || "Catatan gagal disimpan.");
      }
      setEditing(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Catatan gagal disimpan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">Catatan Dosen</h2>
        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-sm font-medium text-brand-500 hover:text-brand-600"
          >
            {notes ? "Edit" : "Tambah catatan"}
          </button>
        )}
      </div>
      {editing ? (
        <div className="mt-3 flex flex-col gap-3">
          <TextArea
            value={value}
            onChange={setValue}
            rows={3}
            placeholder="Catatan opsional tentang mahasiswa ini..."
          />
          {error && <Alert variant="error" title="Gagal menyimpan" message={error} />}
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={handleSave} loading={saving}>
              Simpan
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setValue(notes || "");
                setEditing(false);
                setError("");
              }}
            >
              Batal
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-gray-500">{notes || "Belum ada catatan (opsional)."}</p>
      )}
    </div>
  );
}
