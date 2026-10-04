"use client";

import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { PasswordField } from "@/components/form/input/PasswordField";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function LoginForm({ continueAsAdminEmail }: { continueAsAdminEmail?: string | null }) {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const googleDenied = searchParams.get("error") === "google_denied";
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Sign in failed"));
      }

      const data = await res.json().catch(() => null);
      // One navigation, no router.refresh() after it: the destination's
      // auth-dependent layout (admin-ifa/layout.tsx, or the verify page) isn't
      // mounted on this page, so the router fetches it fresh with the new
      // cookie anyway — a refresh on top only rendered the whole dashboard
      // (17 backend calls) a second time. The shared (admin) layout above
      // both only reads the locale, not the session.
      // Password accepted but a second factor is set up: finish it first.
      if (data?.mfaRequired) {
        router.replace("/login-admin-ifa/verify?next=/admin-ifa");
        return;
      }

      router.replace("/admin-ifa");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Sign in failed"));
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="mb-2 text-title-sm font-semibold text-gray-800 dark:text-white/90">
          {t("Admin sign in")}
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">{t("Restricted area.")}</p>
      </div>
      {continueAsAdminEmail && (
        <>
          <div className="mb-5 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 dark:border-brand-800 dark:bg-brand-500/10">
            <p className="mb-3 text-sm text-gray-600 dark:text-gray-300">
              {t("Sudah login sebagai {email}", { email: continueAsAdminEmail })}
            </p>
            <a
              href="/api/auth/google/login?intent=admin&redirect_to=/admin-ifa"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-3 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600"
            >
              {t("Lanjut sebagai admin")}
            </a>
          </div>
          <div className="mb-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-gray-200 dark:bg-gray-700" />
            <span className="text-xs text-gray-400">{t("atau")}</span>
            <span className="h-px flex-1 bg-gray-200 dark:bg-gray-700" />
          </div>
        </>
      )}
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <Label htmlFor="admin-username">{t("Username")}</Label>
          <Input
            id="admin-username"
            name="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="admin-password">{t("Password")}</Label>
            <Link
              href="/forgot-password"
              className="mb-1.5 text-xs font-medium text-brand-500 hover:text-brand-600"
            >
              {t("Lupa password?")}
            </Link>
          </div>
          <PasswordField
            id="admin-password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {googleDenied && !error && (
          <Alert
            variant="error"
            title={t("Akun Google ditolak")}
            message={t("Akun Google tersebut tidak memiliki akses admin.")}
          />
        )}
        {error && <Alert variant="error" title={t("Couldn't sign in")} message={error} />}
        <Button type="submit" className="w-full" size="sm" loading={submitting}>
          {t("Sign in")}
        </Button>
      </form>
      <div className="mt-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-gray-200 dark:bg-gray-700" />
        <span className="text-xs text-gray-400">{t("atau")}</span>
        <span className="h-px flex-1 bg-gray-200 dark:bg-gray-700" />
      </div>
      <a
        href="/api/auth/google/login?intent=admin&redirect_to=/admin-ifa"
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 transition hover:bg-gray-50 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/3"
      >
        {t("Login dengan Google")}
      </a>
    </div>
  );
}
