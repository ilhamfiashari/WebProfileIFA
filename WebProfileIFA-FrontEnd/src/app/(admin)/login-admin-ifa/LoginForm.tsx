"use client";

import styles from "@/components/portal-entry/PortalEntry.module.css";
import Alert from "@/components/ui/alert/Alert";
import { useLocale, useT } from "@/i18n/client";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function LoginForm({ continueAsAdminEmail }: { continueAsAdminEmail?: string | null }) {
  const t = useT();
  const en = useLocale() === "en";
  const router = useRouter();
  const searchParams = useSearchParams();
  const googleDenied = searchParams.get("error") === "google_denied";
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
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
      <form onSubmit={handleSubmit} className={styles.form} aria-busy={submitting}>
        <div>
          <label htmlFor="admin-username">{en ? "Username" : "Nama pengguna"}</label>
          <input
            id="admin-username"
            name="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div>
          <div className={styles.passwordHeader}>
            <label htmlFor="admin-password">{en ? "Password" : "Kata sandi"}</label>
            <Link href="/forgot-password">{en ? "Forgot password?" : "Lupa kata sandi?"}</Link>
          </div>
          <div className={styles.password}>
            <input
              id="admin-password"
              name="password"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="button" onClick={() => setVisible((value) => !value)} aria-controls="admin-password"
              aria-label={visible ? (en ? "Hide password" : "Sembunyikan kata sandi") : (en ? "Show password" : "Tampilkan kata sandi")}>
              {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          </div>
        </div>
        {googleDenied && !error && (
          <div role="alert">
            <Alert
              variant="error"
              title={t("Akun Google ditolak")}
              message={t("Akun Google tersebut tidak memiliki akses admin.")}
            />
          </div>
        )}
        {error && (
          <div role="alert">
            <Alert variant="error" title={t("Couldn't sign in")} message={error} />
          </div>
        )}
        <button type="submit" className={`${styles.action} ${styles.primary}`} disabled={submitting}>
          <span />
          <span>{submitting ? (en ? "Signing in…" : "Sedang masuk…") : t("Sign in")}</span>
          {submitting ? <LoaderCircle aria-hidden="true" className={styles.spinner} /> : <ArrowRight aria-hidden="true" />}
        </button>
      </form>
    </div>
  );
}
