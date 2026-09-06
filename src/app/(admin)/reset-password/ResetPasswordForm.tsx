"use client";

import Label from "@/components/form/Label";
import { PasswordField } from "@/components/form/input/PasswordField";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ResetPasswordForm() {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (newPassword !== confirmPassword) {
      setError("New password and confirmation don't match");
      return;
    }
    if (newPassword.length < 12) {
      setError("New password must be at least 12 characters long");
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
        throw new Error(data?.message || "Failed to reset password");
      }
      router.replace("/login-admin-ifa?passwordChanged=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password");
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="mb-2 text-title-sm font-semibold text-gray-800 dark:text-white/90">
          Reset password
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Choose a new password.</p>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <Label htmlFor="new-password">New password</Label>
          <PasswordField
            id="new-password"
            name="newPassword"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="confirm-password">Confirm new password</Label>
          <PasswordField
            id="confirm-password"
            name="confirmPassword"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
        </div>
        {error && <Alert variant="error" title="Couldn't reset password" message={error} />}
        <Button type="submit" className="w-full" size="sm" loading={submitting}>
          Reset password
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-gray-500 dark:text-gray-400">
        <Link href="/login-admin-ifa" className="font-medium text-brand-500 hover:text-brand-600">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
