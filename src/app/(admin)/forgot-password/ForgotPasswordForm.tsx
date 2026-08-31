"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import Link from "next/link";
import { useState } from "react";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
        signal: AbortSignal.timeout(25_000),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || "Permintaan reset password gagal");
      }

      setMessage(
        data?.message ||
          "Jika email terdaftar, tautan reset password akan dikirim dalam beberapa menit.",
      );
      setEmail("");
    } catch (caught) {
      setError(
        caught instanceof DOMException && caught.name === "TimeoutError"
          ? "Server email tidak merespons. Periksa konfigurasi SMTP lalu coba lagi."
          : caught instanceof Error
            ? caught.message
            : "Permintaan reset password gagal",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="mb-2 text-title-sm font-semibold text-gray-800 dark:text-white/90">
          Lupa password
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Masukkan email admin untuk menerima tautan reset yang berlaku selama 30 menit.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <Label htmlFor="admin-email">Email</Label>
          <Input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>

        {message && <Alert variant="success" title="Periksa email" message={message} />}
        {error && <Alert variant="error" title="Tidak dapat mengirim tautan" message={error} />}

        <Button type="submit" className="w-full" size="sm" loading={submitting}>
          Kirim tautan reset
        </Button>

        <Link
          href="/login-admin-ifa"
          className="text-center text-sm font-medium text-brand-500 hover:text-brand-600"
        >
          Kembali ke halaman masuk
        </Link>
      </form>
    </div>
  );
}
