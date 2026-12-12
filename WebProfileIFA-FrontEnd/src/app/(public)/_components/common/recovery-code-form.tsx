"use client";

import { useEffect, useRef, useState } from "react";

import { accountFetch, errorMessage } from "../../_lib/account-fetch";
import { cn } from "../../_lib/utils";
import { buttonVariants } from "../ui/button";
import { Input } from "../ui/input";
import { useT } from "@/i18n/client";
import {
  RECOVERY_CODE_PLACEHOLDER,
  formatRecoveryCode,
  isCompleteRecoveryCode,
} from "@/lib/recoveryCode";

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
      await accountFetch("/api/auth/mfa/recovery", { method: "POST", body: { code: value } });
      // Navigation follows; the guard stays set so nothing can fire twice.
      onVerified();
    } catch (caught) {
      setError(errorMessage(caught));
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
      className="grid gap-4"
    >
      <p className="text-center text-sm text-muted-foreground">
        {t("Masukkan salah satu kode pemulihan kamu. Setiap kode hanya berlaku sekali.")}
      </p>
      <Input
        ref={inputRef}
        id="mfa-recovery-code"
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
        aria-label={t("Kode pemulihan")}
        aria-invalid={Boolean(error)}
        className={cn(
          "h-12 text-center font-mono text-lg uppercase tracking-widest",
          error && "border-destructive text-destructive focus-visible:ring-destructive",
        )}
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={busy || !isCompleteRecoveryCode(code)}
        className={cn(buttonVariants({}), "w-full")}
      >
        {busy ? t("Memverifikasi…") : t("Verifikasi")}
      </button>
      <button
        type="button"
        onClick={onBack}
        disabled={busy}
        className="text-sm font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
      >
        {t("Kembali ke metode utama")}
      </button>
    </form>
  );
}
