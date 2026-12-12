"use client";

import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { LockKeyhole } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AdminMfaChallenge } from "../../_components/AdminMfaChallenge";
import {
  AdminApiError,
  adminFetch,
  errorMessage,
  signOutAndGoToLogin,
} from "../../_lib/admin-fetch";
import type { MfaMethod } from "./types";

type Part = "passphrase" | "mfa";

type Props = {
  /** The parts the backend asked for (STEP_UP_REQUIRED.need), in order. */
  need: string[];
  method: MfaMethod;
  maskedEmail: string | null;
  /** Every requested part is verified; the caller replays what was blocked. */
  onDone: () => void;
  onCancel: () => void;
};

/**
 * "Verify again to change this setting": shows only the parts still missing,
 * in the order the backend listed them. The admin password (the passphrase
 * half) comes first, then the second factor. Remount it (new `key`) whenever a
 * fresh STEP_UP_REQUIRED answer brings a different `need`.
 */
export function StepUpPanel({ need, method, maskedEmail, onDone, onCancel }: Props) {
  const t = useT();
  const steps = useMemo(
    () =>
      need.filter(
        (part): part is Part => part === "passphrase" || (part === "mfa" && method !== "none"),
      ),
    [need, method],
  );
  const [index, setIndex] = useState(0);
  const current = steps[index];

  const advance = () => {
    if (index + 1 >= steps.length) onDone();
    else setIndex(index + 1);
  };

  // Nothing this panel can ask for (e.g. only "passphrase_setup", or "mfa"
  // while MFA is off). Replaying would just hit the same 403 again, so stop
  // here instead of looping.
  if (!current) {
    return (
      <div className="flex flex-col gap-4 rounded-xl border border-gray-200 p-4 dark:border-gray-800">
        <Alert
          variant="error"
          title={t("Couldn't verify")}
          message={t("Verification can't be completed. Reload the page.")}
        />
        <button
          type="button"
          onClick={onCancel}
          className="self-start text-sm font-medium text-brand-500 hover:text-brand-600"
        >
          {t("Back")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-gray-200 p-4 dark:border-gray-800">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/10">
          <LockKeyhole className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">
            {t("Verify again to change this setting")}
          </p>
          {steps.length > 1 && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t("Step {current} of {total}", {
                current: index + 1,
                total: steps.length,
              })}
            </p>
          )}
        </div>
      </div>

      {current === "passphrase" ? (
        <PassphraseStep onVerified={advance} />
      ) : (
        <AdminMfaChallenge
          method={method as Exclude<MfaMethod, "none">}
          maskedEmail={maskedEmail ?? "your admin email"}
          onVerified={advance}
        />
      )}

      <button
        type="button"
        onClick={onCancel}
        className="self-start text-sm font-medium text-brand-500 hover:text-brand-600"
      >
        {t("Back")}
      </button>
    </div>
  );
}

function PassphraseStep({ onVerified }: { onVerified: () => void }) {
  const t = useT();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submittingRef = useRef(false);
  const [focusKey, setFocusKey] = useState(0);

  // Focus on mount, and again after a rejected password (once the field is
  // enabled again).
  useEffect(() => {
    document.getElementById("admin-stepup-password")?.focus();
  }, [focusKey]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current || !password) return;
    submittingRef.current = true;
    setBusy(true);
    setError("");
    try {
      await adminFetch("/api/admin/security/step-up/passphrase", {
        method: "POST",
        body: { passphrase: password },
      });
      onVerified();
    } catch (caught) {
      if (caught instanceof AdminApiError && caught.status === 401) {
        // Too many wrong passwords: the backend revoked this session.
        await signOutAndGoToLogin();
        return;
      }
      setError(t(errorMessage(caught)));
      setPassword("");
      setBusy(false);
      submittingRef.current = false;
      setFocusKey((key) => key + 1);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <Label htmlFor="admin-stepup-password">{t("Enter your admin password to verify")}</Label>
        <Input
          id="admin-stepup-password"
          type="password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            if (error) setError("");
          }}
          autoComplete="current-password"
          error={Boolean(error)}
          disabled={busy}
        />
      </div>
      {error && <Alert variant="error" title={t("Couldn't verify")} message={error} />}
      <Button type="submit" size="sm" className="w-full" loading={busy} disabled={!password}>
        {t("Verify")}
      </Button>
    </form>
  );
}
