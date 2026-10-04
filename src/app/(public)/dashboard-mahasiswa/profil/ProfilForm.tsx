"use client";

import { Lock, Pencil, Save, User } from "lucide-react";
import type { MyThesisProfile } from "@/utils/api";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonVariants } from "../../_components/ui/button";
import { useT } from "@/i18n/client";
import { SignatureUpload } from "./SignatureUpload";

function LockedField({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-muted-foreground">{label}</label>
      <div className="flex h-10 items-center justify-between rounded-lg border border-border bg-muted/50 px-3 text-sm text-foreground">
        <span className="truncate">{value}</span>
        <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      </div>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ProfilForm({ profile, email }: { profile: MyThesisProfile; email: string }) {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState(profile.name || "");
  const [thesisTitle, setThesisTitle] = useState(profile.thesisTitle || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const dirty =
    name !== (profile.name || "") ||
    thesisTitle !== (profile.thesisTitle || "") ||
    phone !== (profile.phone || "");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess(false);
    try {
      const response = await fetch("/api/thesis-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, thesisTitle, phone }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(t(data?.message || "Profil gagal diperbarui."));
      }
      setSuccess(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Profil gagal diperbarui."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-border bg-background p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-primary" />
          <div>
            <h2 className="font-heading text-lg text-foreground">{t("Informasi Profil")}</h2>
            <p className="text-xs text-muted-foreground">
              {t("Berikut adalah informasi data diri dan pengajuan Tugas Akhir kamu.")}
            </p>
          </div>
        </div>
        <button
          type="submit"
          disabled={!dirty || submitting}
          className={`inline-flex items-center gap-1.5 ${buttonVariants({ size: "sm" })}`}
        >
          <Save className="h-3.5 w-3.5" />
          {submitting ? t("Menyimpan…") : t("Simpan Perubahan")}
        </button>
      </div>

      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
      {success && !dirty && (
        <p className="mt-3 text-xs font-semibold text-emerald-600">
          {t("Profil berhasil diperbarui.")}
        </p>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <LockedField
          label={t("NIM")}
          value={profile.nim}
          hint={t("Tidak dapat diubah — hubungi dosen pembimbing.")}
        />

        <div>
          <label
            htmlFor="profile-name"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {t("Nama")}
          </label>
          <div className="relative">
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 pr-9 text-sm text-foreground"
            />
            <Pencil className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          </div>
        </div>

        <LockedField
          label={t("Email")}
          value={profile.email || email}
          hint={t("Tidak dapat diubah — hubungi dosen pembimbing.")}
        />

        <div>
          <label
            htmlFor="profile-phone"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {t("No HP")}
          </label>
          <div className="relative">
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder={t("Contoh: 081234567890")}
              className={`h-10 w-full rounded-lg border px-3 pr-9 text-sm text-foreground ${
                phone.trim()
                  ? "border-border bg-background"
                  : "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30"
              }`}
            />
            <Pencil className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          </div>
          {!phone.trim() && (
            <p className="mt-1 text-[11px] text-red-600">
              {t("Nomor HP belum diisi. Mohon lengkapi untuk memudahkan komunikasi.")}
            </p>
          )}
        </div>

        <LockedField label={t("Skema")} value={t(profile.scheme || "Reguler")} />

        <div className="sm:col-span-2">
          <label
            htmlFor="profile-thesis-title"
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            {t("Judul yang diusulkan")}
          </label>
          <div className="relative">
            <textarea
              id="profile-thesis-title"
              value={thesisTitle}
              onChange={(event) => setThesisTitle(event.target.value)}
              rows={2}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 pr-9 text-sm text-foreground"
            />
            <Pencil className="pointer-events-none absolute right-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          </div>
        </div>

        <LockedField label={t("Status")} value={t(profile.status)} />
      </div>

      <SignatureUpload hasSignature={profile.hasSignature} />
    </form>
  );
}
