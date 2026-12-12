"use client";

import Label from "@/components/form/Label";
import { PasswordField } from "@/components/form/input/PasswordField";
import Switch from "@/components/form/switch/Switch";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { CheckCircle2, Circle, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AdminMfaChallenge } from "../../_components/AdminMfaChallenge";
import {
  AdminApiError,
  adminFetch,
  errorMessage,
  isStepUpRequired,
  signOutAndGoToLogin,
  stepUpNeeds,
} from "../../_lib/admin-fetch";
import type { MfaMethod } from "./types";

type Payload = {
  currentPassword: string;
  newPassword: string;
  logoutOtherSessions: boolean;
};

type Props = {
  /** The admin's current second factor; the backend asks for a fresh check when it isn't "none". */
  mfaMethod: MfaMethod;
  maskedEmail: string | null;
};

const RULES = [
  {
    label: msg("At least 12 characters"),
    test: (value: string) => value.length >= 12,
  },
  {
    label: msg("Contains uppercase and lowercase letters"),
    test: (value: string) => /[a-z]/.test(value) && /[A-Z]/.test(value),
  },
  {
    label: msg("Contains a number"),
    test: (value: string) => /\d/.test(value),
  },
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

export function ChangePasswordForm({ mfaMethod, maskedEmail }: Props) {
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
  // Step-up: the payload the backend refused (kept only in this ref, never in
  // state or storage), whether the "verify again" panel is open, and a key that
  // remounts the challenge for every new round.
  const heldRef = useRef<Payload | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [round, setRound] = useState(0);

  const passed = useMemo(() => RULES.map((rule) => rule.test(newPassword)), [newPassword]);
  const score = newPassword ? passed.filter(Boolean).length : 0;
  const strength = STRENGTH[score];

  const send = async (payload: Payload) => {
    setSubmitting(true);
    try {
      const result = await adminFetch<{ signedOutSessions?: number }>(
        "/api/admin/change-password",
        { method: "POST", body: payload },
      );
      heldRef.current = null;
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
      if (caught instanceof AdminApiError && caught.status === 401) {
        // Session revoked after too many wrong current passwords (or expired).
        heldRef.current = null;
        await signOutAndGoToLogin();
        return;
      }
      if (isStepUpRequired(caught)) {
        const needs = stepUpNeeds(caught);
        // Only a fresh second-factor check can be run here. Anything else (or
        // no second factor on file) would just answer 403 again.
        if (mfaMethod === "none" || needs.length === 0 || needs.some((part) => part !== "mfa")) {
          heldRef.current = null;
          setError(t("Verification can't be completed. Reload the page."));
        } else {
          heldRef.current = payload;
          setRound((value) => value + 1);
          setVerifying(true);
        }
        return;
      }
      heldRef.current = null;
      setError(t(errorMessage(caught, "Failed to change password.")));
    } finally {
      setSubmitting(false);
    }
  };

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

    await send({
      currentPassword,
      newPassword,
      logoutOtherSessions: logoutOthers,
    });
  };

  const cancelVerify = () => {
    heldRef.current = null;
    setVerifying(false);
  };

  // The second factor is accepted: replay the held request exactly once. If
  // the backend asks again, `send` reopens the panel for a new user action.
  const onVerified = () => {
    const held = heldRef.current;
    heldRef.current = null;
    setVerifying(false);
    if (held) void send(held);
  };

  // MFA switched off by a server refresh while the panel is open: nothing left
  // to verify, so drop the held password and show the form again.
  useEffect(() => {
    if (mfaMethod === "none") {
      heldRef.current = null;
      setVerifying(false);
    }
  }, [mfaMethod]);

  const showPanel = verifying && mfaMethod !== "none";

  // The form stays mounted (just hidden) while the panel is open, so the
  // switch and the password fields keep their state.
  return (
    <>
      {showPanel && (
        <div className="flex w-full flex-col gap-4 rounded-xl border border-gray-200 p-4 dark:border-gray-800">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/10">
              <LockKeyhole className="h-4 w-4" aria-hidden />
            </span>
            <p className="min-w-0 text-sm font-medium text-gray-800 dark:text-white/90">
              {t("Verify again to change your password")}
            </p>
          </div>
          <AdminMfaChallenge
            key={round}
            method={mfaMethod}
            maskedEmail={maskedEmail ?? "your admin email"}
            onVerified={onVerified}
          />
          <button
            type="button"
            onClick={cancelVerify}
            className="self-start text-sm font-medium text-brand-500 hover:text-brand-600"
          >
            {t("Back")}
          </button>
        </div>
      )}
      <form
        onSubmit={handleSubmit}
        className={`flex w-full flex-col gap-4${showPanel ? " hidden" : ""}`}
        aria-hidden={showPanel}
      >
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
          <Switch
            label={t("Log out from other devices")}
            defaultChecked
            onChange={setLogoutOthers}
          />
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
    </>
  );
}
