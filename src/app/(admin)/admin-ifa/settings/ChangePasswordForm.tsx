"use client";

import Label from "@/components/form/Label";
import { PasswordField } from "@/components/form/input/PasswordField";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { CheckCircle2, Circle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { adminFetch, errorMessage } from "../../_lib/admin-fetch";

const RULES = [
  { label: msg("At least 12 characters"), test: (value: string) => value.length >= 12 },
  {
    label: msg("Contains uppercase and lowercase letters"),
    test: (value: string) => /[a-z]/.test(value) && /[A-Z]/.test(value),
  },
  { label: msg("Contains a number"), test: (value: string) => /\d/.test(value) },
  {
    label: msg("Contains a special symbol (e.g. !@#$%^&*)"),
    test: (value: string) => /[^A-Za-z0-9]/.test(value),
  },
];

const STRENGTH = [
  { label: msg("Too weak"), bar: "bg-error-500", text: "text-error-500" },
  { label: msg("Weak"), bar: "bg-error-500", text: "text-error-500" },
  { label: msg("Fair"), bar: "bg-warning-500", text: "text-warning-500" },
  { label: msg("Good"), bar: "bg-success-500", text: "text-success-500" },
  { label: msg("Strong"), bar: "bg-success-500", text: "text-success-500" },
];

export function ChangePasswordForm() {
  const t = useT();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  // On by default: a password change is usually a reaction to something.
  const [logoutOthers, setLogoutOthers] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const passed = useMemo(() => RULES.map((rule) => rule.test(newPassword)), [newPassword]);
  const score = newPassword ? passed.filter(Boolean).length : 0;
  const strength = STRENGTH[score];

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirmPassword) {
      setError(t("New password and confirmation don't match."));
      return;
    }
    if (newPassword.length < 12) {
      setError(t("New password must be at least 12 characters long."));
      return;
    }

    setSubmitting(true);
    try {
      const result = await adminFetch<{ signedOutSessions?: number }>(
        "/api/admin/change-password",
        {
          method: "POST",
          body: { currentPassword, newPassword, logoutOtherSessions: logoutOthers },
        },
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      const signedOut = result.signedOutSessions ?? 0;
      setSuccess(
        signedOut > 0
          ? t("Password updated. {signedOut} other session{v} signed out.", {
              signedOut,
              v: signedOut === 1 ? " was" : "s were",
            })
          : t("Password updated."),
      );
      router.refresh();
    } catch (caught) {
      setError(t(errorMessage(caught, "Failed to change password.")));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4">
      <div>
        <Label htmlFor="current-password">{t("Current password")}</Label>
        <PasswordField
          id="current-password"
          name="currentPassword"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor="new-password">{t("New password")}</Label>
        <PasswordField
          id="new-password"
          name="newPassword"
          autoComplete="new-password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          required
        />
        <div className="mt-2 flex items-center gap-3">
          <div className="flex flex-1 gap-1" aria-hidden>
            {[0, 1, 2, 3].map((index) => (
              <span
                key={index}
                className={`h-1.5 flex-1 rounded-full ${
                  index < score ? strength.bar : "bg-gray-200 dark:bg-gray-700"
                }`}
              />
            ))}
          </div>
          <span
            className={`w-16 text-right text-xs font-medium ${newPassword ? strength.text : "text-gray-400"}`}
          >
            {newPassword ? strength.label : ""}
          </span>
        </div>
      </div>
      <div>
        <Label htmlFor="confirm-password">{t("Confirm new password")}</Label>
        <PasswordField
          id="confirm-password"
          name="confirmPassword"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
        />
      </div>

      <ul className="flex flex-col gap-1.5">
        {RULES.map((rule, index) => (
          <li
            key={rule.label}
            className={`flex items-center gap-2 text-xs ${
              passed[index] ? "text-gray-700 dark:text-gray-300" : "text-gray-400"
            }`}
          >
            {passed[index] ? (
              <CheckCircle2 className="h-4 w-4 text-success-500" aria-hidden />
            ) : (
              <Circle className="h-4 w-4" aria-hidden />
            )}
            {t(rule.label)}
          </li>
        ))}
      </ul>

      <div className="rounded-xl border border-gray-200 px-4 py-3 dark:border-gray-800">
        <Switch label={t("Log out from other devices")} defaultChecked onChange={setLogoutOthers} />
        <p className="mt-1 pl-14 text-xs text-gray-500 dark:text-gray-400">
          {t("Sign out from all other active sessions after changing your password.")}
        </p>
      </div>

      {error && <Alert variant="error" title={t("Couldn't change password")} message={error} />}
      {success && <Alert variant="success" title={t("Done")} message={success} />}
      <Button type="submit" size="sm" loading={submitting}>
        {t("Update Password")}
      </Button>
    </form>
  );
}
