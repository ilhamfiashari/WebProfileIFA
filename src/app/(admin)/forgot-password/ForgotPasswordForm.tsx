"use client";

import styles from "@/components/portal-entry/PortalEntry.module.css";
import Alert from "@/components/ui/alert/Alert";
import { useT } from "@/i18n/client";
import { ArrowLeft, ArrowRight, LoaderCircle } from "lucide-react";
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
      {message ? (
        <Alert variant="success" title={t("Check your email")} message={message} />
      ) : (
        <form onSubmit={handleSubmit} className={styles.form} aria-busy={submitting}>
          <div>
            <label htmlFor="forgot-email">{t("Email")}</label>
            <input
              id="forgot-email"
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          {error && (
            <div role="alert">
              <Alert variant="error" title={t("Couldn't send reset link")} message={error} />
            </div>
          )}
          <button type="submit" className={`${styles.action} ${styles.primary}`} disabled={submitting}>
            <span />
            <span>{t("Send reset link")}</span>
            {submitting ? (
              <LoaderCircle aria-hidden="true" className={styles.spinner} />
            ) : (
              <ArrowRight aria-hidden="true" />
            )}
          </button>
        </form>
      )}
      <div className={styles.divider}>{t("atau")}</div>
      <Link href="/login-admin-ifa" className={`${styles.action} ${styles.secondary}`}>
        <ArrowLeft aria-hidden="true" />
        <span>{t("Back to sign in")}</span>
        <span />
      </Link>
    </div>
  );
}
