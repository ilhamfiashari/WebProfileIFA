"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import Link from "next/link";
import { useState } from "react";

export function ForgotPasswordForm() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/admin/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(t(data?.message || "Request failed"));
      }
      setMessage(
        t(data?.message || "If that email is registered, a reset link will arrive shortly."),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Request failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="mb-2 text-title-sm font-semibold text-gray-800 dark:text-white/90">
          {t("Forgot password")}
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t("Enter the admin account email and we'll send a reset link.")}
        </p>
      </div>
      {message ? (
        <Alert variant="success" title={t("Check your email")} message={message} />
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <Label htmlFor="forgot-email">{t("Email")}</Label>
            <Input
              id="forgot-email"
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          {error && <Alert variant="error" title={t("Couldn't send reset link")} message={error} />}
          <Button type="submit" className="w-full" size="sm" loading={submitting}>
            {t("Send reset link")}
          </Button>
        </form>
      )}
      <p className="mt-5 text-center text-sm text-gray-500 dark:text-gray-400">
        <Link href="/login-admin-ifa" className="font-medium text-brand-500 hover:text-brand-600">
          {t("Back to sign in")}
        </Link>
      </p>
    </div>
  );
}
