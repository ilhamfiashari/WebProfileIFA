"use client";

import type { MyThesisProfile } from "@/utils/api";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonVariants } from "../../_components/ui/button";

export function ProfilForm({ profile, email }: { profile: MyThesisProfile; email: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name || "");
  const [thesisTitle, setThesisTitle] = useState(profile.thesisTitle || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/thesis-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, thesisTitle, phone }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || "Profil gagal diperbarui.");
      }
      setEditing(false);
      setSuccess(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Profil gagal diperbarui.");
    } finally {
      setSubmitting(false);
    }
  };

  if (editing) {
    return (
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-border bg-background p-5 shadow-sm"
      >
        <h2 className="font-heading text-lg text-foreground">Edit Profil</h2>
        <div className="mt-4 flex flex-col gap-4">
          <div>
            <label
              htmlFor="profile-name"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Nama
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            />
          </div>
          <div>
            <label
              htmlFor="profile-thesis-title"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Judul yang diusulkan
            </label>
            <textarea
              id="profile-thesis-title"
              value={thesisTitle}
              onChange={(event) => setThesisTitle(event.target.value)}
              rows={2}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            />
          </div>
          <div>
            <label
              htmlFor="profile-phone"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              No HP
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="Contoh: 081234567890"
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
            />
          </div>
        </div>
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        <div className="mt-4 flex gap-2">
          <button type="submit" disabled={submitting} className={buttonVariants({ size: "sm" })}>
            {submitting ? "Menyimpan…" : "Simpan"}
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted"
          >
            Batal
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-lg text-foreground">Profil</h2>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="text-sm font-semibold text-primary hover:underline"
        >
          Edit
        </button>
      </div>
      {success && (
        <p className="mt-2 text-xs font-semibold text-emerald-600">Profil berhasil diperbarui.</p>
      )}
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">NIM</dt>
          <dd className="text-sm text-foreground">{profile.nim}</dd>
          <p className="mt-0.5 text-[11px] text-muted-foreground/70">
            Tidak dapat diubah — hubungi dosen pembimbing.
          </p>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Nama</dt>
          <dd className="text-sm text-foreground">{profile.name || "-"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Email</dt>
          <dd className="text-sm text-foreground">{profile.email || email}</dd>
          <p className="mt-0.5 text-[11px] text-muted-foreground/70">
            Tidak dapat diubah — hubungi dosen pembimbing.
          </p>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">No HP</dt>
          <dd className="text-sm text-foreground">{profile.phone || "Belum diisi"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Skema</dt>
          <dd className="text-sm text-foreground">{profile.scheme || "Reguler"}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted-foreground">Judul yang diusulkan</dt>
          <dd className="text-sm text-foreground">{profile.thesisTitle || "Belum diisi"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Status</dt>
          <dd className="text-sm text-foreground">{profile.status}</dd>
        </div>
      </dl>
    </div>
  );
}
