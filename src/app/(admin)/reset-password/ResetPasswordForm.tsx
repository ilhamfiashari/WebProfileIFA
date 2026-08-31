"use client";

import Label from "@/components/form/Label";
import { PasswordField } from "@/components/form/input/PasswordField";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import Link from "next/link";
import { useEffect, useState } from "react";

export function ResetPasswordForm() {
  const [tokenValid, setTokenValid] = useState(false);
  const [tokenReady, setTokenReady] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/admin/reset-password", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => setTokenValid(data?.valid === true))
      .catch(() => setTokenValid(false))
      .finally(() => setTokenReady(true));
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!tokenValid) {
      setError("Tautan reset tidak valid atau tidak lengkap.");
      return;
    }
    if (newPassword.length < 12) {
      setError("Password baru minimal 12 karakter.");
      return;
    }
    if (new TextEncoder().encode(newPassword).length > 72) {
      setError("Password baru maksimal 72 byte.");
      return;
    }
    if (newPassword !== confirmation) {
      setError("Konfirmasi password tidak sama.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/admin/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || "Reset password gagal");
      }

      setTokenValid(false);
      setNewPassword("");
      setConfirmation("");
      setSuccess(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Reset password gagal");
    } finally {
      setSubmitting(false);
    }
  };

  if (!tokenReady) {
    return <p className="text-sm text-gray-500 dark:text-gray-400">Memeriksa tautan reset…</p>;
  }

  if (success) {
    return (
      <div className="space-y-5">
        <Alert
          variant="success"
          title="Password berhasil diperbarui"
          message="Semua sesi lama telah dikeluarkan. Silakan masuk menggunakan password baru."
        />
        <Link
          href="/login-admin-ifa"
          className="inline-flex w-full items-center justify-center rounded-lg bg-brand-500 px-4 py-3 text-sm font-medium text-white hover:bg-brand-600"
        >
          Masuk ke dashboard
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="mb-2 text-title-sm font-semibold text-gray-800 dark:text-white/90">
          Atur password baru
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Gunakan minimal 12 karakter. Tautan reset hanya dapat digunakan satu kali.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <Label htmlFor="new-password">Password baru</Label>
          <PasswordField
            id="new-password"
            name="newPassword"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="confirm-password">Konfirmasi password</Label>
          <PasswordField
            id="confirm-password"
            name="confirmPassword"
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            required
          />
        </div>

        {!tokenValid && (
          <Alert
            variant="error"
            title="Tautan tidak valid"
            message="Minta tautan reset password baru dari halaman lupa password."
          />
        )}
        {error && <Alert variant="error" title="Reset password gagal" message={error} />}

        <Button
          type="submit"
          className="w-full"
          size="sm"
          loading={submitting}
          disabled={!tokenValid}
        >
          Simpan password baru
        </Button>

        <Link
          href="/forgot-password"
          className="text-center text-sm font-medium text-brand-500 hover:text-brand-600"
        >
          Minta tautan baru
        </Link>
      </form>
    </div>
  );
}
