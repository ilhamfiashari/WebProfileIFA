"use client";

import { useLocale, useT } from "@/i18n/client";
import styles from "@/components/portal-entry/PortalEntry.module.css";
import Alert from "@/components/ui/alert/Alert";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ResetPasswordForm() {
  const t = useT();
  const en = useLocale() === "en";
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (newPassword !== confirmPassword) {
      setError(t("New password and confirmation don't match"));
      return;
    }
    if (newPassword.length < 12) {
      setError(t("New password must be at least 12 characters long"));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Failed to reset password"));
      }
      router.replace("/login-admin-ifa?passwordChanged=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to reset password"));
      setSubmitting(false);
    }
  };

  return (
    <div>
      <form onSubmit={handleSubmit} className={styles.form} aria-busy={submitting}>
        <div>
          <label htmlFor="new-password">{t("New password")}</label>
          <div className={styles.password}>
            <input
              id="new-password"
              name="newPassword"
              type={showNew ? "text" : "password"}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-controls="new-password"
              aria-label={
                showNew
                  ? (en ? "Hide password" : "Sembunyikan kata sandi")
                  : (en ? "Show password" : "Tampilkan kata sandi")
              }
            >
              {showNew ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="confirm-password">{t("Confirm new password")}</label>
          <div className={styles.password}>
            <input
              id="confirm-password"
              name="confirmPassword"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-controls="confirm-password"
              aria-label={
                showConfirm
                  ? (en ? "Hide password" : "Sembunyikan kata sandi")
                  : (en ? "Show password" : "Tampilkan kata sandi")
              }
            >
              {showConfirm ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          </div>
        </div>
        {error && (
          <div role="alert">
            <Alert variant="error" title={t("Couldn't reset password")} message={error} />
          </div>
        )}
        <button type="submit" className={`${styles.action} ${styles.primary}`} disabled={submitting}>
          <span />
          <span>{t("Reset password")}</span>
          {submitting ? (
            <LoaderCircle aria-hidden="true" className={styles.spinner} />
          ) : (
            <ArrowRight aria-hidden="true" />
          )}
        </button>
      </form>
      <div className={styles.divider}>{t("atau")}</div>
      <Link href="/login-admin-ifa" className={`${styles.action} ${styles.secondary}`}>
        <ArrowLeft aria-hidden="true" />
        <span>{t("Back to sign in")}</span>
        <span />
      </Link>
    </div>
  );
}
