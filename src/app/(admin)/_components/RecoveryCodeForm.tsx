"use client";

import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import {
  RECOVERY_CODE_PLACEHOLDER,
  formatRecoveryCode,
  isCompleteRecoveryCode,
} from "@/lib/recoveryCode";
import { useEffect, useRef, useState } from "react";
import { adminFetch, errorMessage } from "../_lib/admin-fetch";

type Props = {
  /** Called once the backend has accepted the recovery code. */
  onVerified: () => void;
  /** Returns to the method the account normally uses. */
  onBack: () => void;
};

/**
 * The "use a recovery code" variant of the second-factor prompt. Accepts the
 * code with or without its dash, in any case, and submits on its own as soon
 * as all ten characters are there.
 */
export function RecoveryCodeForm({ onVerified, onBack }: Props) {
  const t = useT();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = async (value: string) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    setError("");
    try {
      await adminFetch("/api/admin/mfa/recovery/verify", {
        method: "POST",
        body: { code: value },
      });
      // Navigation follows; the guard stays set so nothing can fire twice.
      onVerified();
    } catch (caught) {
      setError(t(errorMessage(caught)));
      setCode("");
      setBusy(false);
      submittingRef.current = false;
      inputRef.current?.focus();
    }
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    const formatted = formatRecoveryCode(next, next.length > code.length);
    setCode(formatted);
    if (error) setError("");
    if (isCompleteRecoveryCode(formatted)) void submit(formatted);
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (isCompleteRecoveryCode(code)) void submit(code);
      }}
      className="flex flex-col gap-4"
    >
      <p className="text-center text-sm text-gray-500 dark:text-gray-400">
        {t("Enter one of your recovery codes. Each code works only once.")}
      </p>
      <input
        ref={inputRef}
        id="admin-mfa-recovery-code"
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        placeholder={RECOVERY_CODE_PLACEHOLDER}
        value={code}
        readOnly={busy}
        onChange={handleChange}
        aria-label={t("Recovery code")}
        aria-invalid={Boolean(error)}
        className={[
          "h-12 w-full rounded-lg border bg-transparent px-4 text-center font-mono text-lg uppercase tracking-widest shadow-theme-xs placeholder:text-gray-400 focus:outline-hidden focus:ring-3 dark:bg-gray-900 dark:placeholder:text-white/30",
          error
            ? "border-error-500 text-error-600 focus:border-error-500 focus:ring-error-500/10 dark:text-error-400"
            : "border-gray-300 text-gray-800 focus:border-brand-300 focus:ring-brand-500/10 dark:border-gray-700 dark:text-white/90 dark:focus:border-brand-800",
        ].join(" ")}
      />
      {error && <Alert variant="error" title={t("Couldn't verify")} message={error} />}
      <Button
        type="submit"
        className="w-full"
        size="sm"
        loading={busy}
        disabled={!isCompleteRecoveryCode(code)}
      >
        {t("Verify")}
      </Button>
      <button
        type="button"
        onClick={onBack}
        disabled={busy}
        className="text-sm font-medium text-brand-500 hover:text-brand-600 disabled:cursor-not-allowed disabled:text-gray-400"
      >
        {t("Back to the main method")}
      </button>
    </form>
  );
}
