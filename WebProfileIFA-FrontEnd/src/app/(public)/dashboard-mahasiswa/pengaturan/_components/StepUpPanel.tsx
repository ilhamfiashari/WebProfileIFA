"use client";

import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";

import { MfaChallenge } from "../../../_components/common/mfa-challenge";
import { Input } from "../../../_components/ui/input";
import { buttonVariants } from "../../../_components/ui/button";
import {
  accountFetch,
  errorMessage,
  isSessionEnded,
  signOutAndGoToLogin,
} from "../../../_lib/account-fetch";
import { cn } from "../../../_lib/utils";
import type { MfaMethod } from "../types";
import { PassphraseReset } from "./PassphraseReset";
import { useT } from "@/i18n/client";

type Part = "passphrase_setup" | "passphrase" | "mfa";

type Props = {
  /** The account email, for the new-passphrase rules in "Lupa passphrase?". */
  email: string;
  /** The parts the backend asked for (STEP_UP_REQUIRED.need). */
  need: string[];
  method: MfaMethod;
  maskedEmail: string;
  /** Every requested part is verified; the caller replays what was blocked. */
  onDone: () => void;
  onCancel: () => void;
  /**
   * Renders the "create a passphrase first" form for `passphrase_setup`.
   * Call `onSaved` with the new passphrase once it is stored. Without this the
   * part cannot be shown (the panel reports that instead of looping).
   */
  renderSetup?: (onSaved: (passphrase: string) => void) => ReactNode;
};

/**
 * "Verify again to change this setting": shows only the parts still missing.
 * The halves are independent, so the order is ours to pick: when a student has
 * no passphrase yet and MFA is on, the second factor goes first, because
 * creating the first passphrase needs it anyway and the student is not asked
 * twice. Remount it (new `key`) whenever a fresh STEP_UP_REQUIRED answer
 * brings a different `need`.
 */
export function StepUpPanel({
  email,
  need,
  method,
  maskedEmail,
  onDone,
  onCancel,
  renderSetup,
}: Props) {
  const t = useT();
  const steps = useMemo(() => {
    const parts = need.filter(
      (part): part is Part =>
        (part === "passphrase_setup" && Boolean(renderSetup)) ||
        part === "passphrase" ||
        (part === "mfa" && method !== "none"),
    );
    return parts.includes("passphrase_setup") && parts.includes("mfa")
      ? [...parts.filter((part) => part === "mfa"), ...parts.filter((part) => part !== "mfa")]
      : parts;
  }, [need, method, renderSetup]);
  const [index, setIndex] = useState(0);
  const current = steps[index];

  // `skipMfa`: the second factor was just verified as part of a passphrase
  // reset, so the "mfa" part (if it comes next) is already done.
  const advance = (skipMfa = false) => {
    let next = index + 1;
    if (skipMfa && steps[next] === "mfa") next += 1;
    if (next >= steps.length) onDone();
    else setIndex(next);
  };

  const backButton = (
    <button
      type="button"
      onClick={onCancel}
      className="justify-self-start text-sm font-medium text-primary hover:underline"
    >
      {t("Kembali")}
    </button>
  );

  // Nothing this panel can ask for (an empty `need`, or "mfa" while MFA is
  // off). Replaying would just hit the same 403 again, so stop here instead
  // of looping.
  if (!current) {
    return (
      <div className="grid gap-4">
        <p role="alert" className="text-sm text-red-600">
          {t("Verifikasi belum bisa diselesaikan. Muat ulang halaman, lalu coba lagi.")}
        </p>
        {backButton}
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
          <LockKeyhole className="h-4 w-4 text-foreground" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">
            {current === "passphrase_setup"
              ? t("Buat passphrase dulu")
              : t("Verifikasi ulang untuk mengubah pengaturan ini")}
          </p>
          {steps.length > 1 && (
            <p className="text-xs text-muted-foreground">
              {t("Langkah {current} dari {total}", { current: index + 1, total: steps.length })}
            </p>
          )}
        </div>
      </div>

      {current === "passphrase_setup" && renderSetup ? (
        <SetupStep renderSetup={renderSetup} onDone={() => advance()} />
      ) : current === "passphrase" ? (
        <PassphraseStep
          email={email}
          method={method}
          maskedEmail={maskedEmail}
          onVerified={advance}
        />
      ) : (
        method !== "none" && (
          <MfaChallenge method={method} maskedEmail={maskedEmail} onVerified={() => advance()} />
        )
      )}

      {backButton}
    </div>
  );
}

/**
 * Opens the passphrase half of the step-up window with text that is only in
 * memory. False when the session is gone (it signs the student out then).
 * Other failures are not fatal: the replay asks for the passphrase normally.
 */
async function openPassphraseWindow(passphrase: string): Promise<boolean> {
  try {
    await accountFetch("/api/user-account/step-up/passphrase", {
      method: "POST",
      body: { passphrase },
    });
  } catch (caught) {
    if (isSessionEnded(caught)) {
      await signOutAndGoToLogin();
      return false;
    }
  }
  return true;
}

/**
 * The inline "create a passphrase first" step. Right after the passphrase is
 * stored, it opens the passphrase half of the window with the very same text
 * (still only in memory), so the student does not have to type it again.
 */
function SetupStep({
  renderSetup,
  onDone,
}: {
  renderSetup: (onSaved: (passphrase: string) => void) => ReactNode;
  onDone: () => void;
}) {
  const t = useT();
  const [opening, setOpening] = useState(false);

  const saved = async (passphrase: string) => {
    setOpening(true);
    if (!(await openPassphraseWindow(passphrase))) return;
    onDone();
  };

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">
        {t("Untuk mengubah pengaturan keamanan, kamu perlu punya passphrase.")}
      </p>
      {opening ? (
        <p className="text-sm text-muted-foreground">{t("Memverifikasi…")}</p>
      ) : (
        renderSetup((passphrase) => void saved(passphrase))
      )}
    </div>
  );
}

function PassphraseStep({
  email,
  method,
  maskedEmail,
  onVerified,
}: {
  email: string;
  method: MfaMethod;
  maskedEmail: string;
  onVerified: (skipMfa?: boolean) => void;
}) {
  const t = useT();
  const router = useRouter();
  const inputId = useId();
  const [resetting, setResetting] = useState(false);
  const [opening, setOpening] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current || !passphrase) return;
    submittingRef.current = true;
    setBusy(true);
    setError("");
    try {
      await accountFetch("/api/user-account/step-up/passphrase", {
        method: "POST",
        body: { passphrase },
      });
      // The guard stays set: the panel moves on or goes away.
      onVerified();
    } catch (caught) {
      if (isSessionEnded(caught)) {
        // Too many wrong passphrases: the backend ended this session.
        await signOutAndGoToLogin();
        return;
      }
      setError(t(errorMessage(caught)));
      setPassphrase("");
      setBusy(false);
      submittingRef.current = false;
      // The field is disabled while busy; focus once it is enabled again.
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  // Forgot it: the emailed-code reset replaces the passphrase. The backend
  // closes the passphrase half when it does, so the new text is verified here
  // right away (it is still in memory) instead of asking for it a second time.
  // An authenticator-app or passkey account also passed its second factor
  // inside the reset, so that part is skipped too.
  if (resetting) {
    if (opening) {
      return <p className="text-sm text-muted-foreground">{t("Memverifikasi…")}</p>;
    }
    return (
      <div className="grid gap-3">
        <p className="text-sm font-medium text-foreground">{t("Atur ulang passphrase")}</p>
        <PassphraseReset
          email={email}
          method={method}
          maskedEmail={maskedEmail}
          onCancel={() => setResetting(false)}
          onDone={async ({ passphrase: chosen }) => {
            setOpening(true);
            router.refresh();
            if (!(await openPassphraseWindow(chosen))) return;
            onVerified(method === "totp" || method === "passkey");
          }}
        />
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-1.5">
        <label htmlFor={inputId} className="text-sm font-medium text-foreground">
          {t("Masukkan passphrase verifikasimu")}
        </label>
        <div className="relative">
          <Input
            ref={inputRef}
            id={inputId}
            type={show ? "text" : "password"}
            value={passphrase}
            onChange={(event) => {
              setPassphrase(event.target.value);
              if (error) setError("");
            }}
            autoComplete="current-password"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            disabled={busy}
            aria-invalid={Boolean(error)}
            className={cn("pr-10", error && "border-destructive focus-visible:ring-destructive")}
          />
          <button
            type="button"
            onClick={() => setShow((value) => !value)}
            aria-label={show ? t("Sembunyikan passphrase") : t("Tampilkan passphrase")}
            aria-pressed={show}
            className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || !passphrase}
        className={cn(buttonVariants({}), "w-full")}
      >
        {busy ? t("Memverifikasi…") : t("Verifikasi")}
      </button>
      <button
        type="button"
        onClick={() => setResetting(true)}
        disabled={busy}
        className="justify-self-start text-sm font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
      >
        {t("Lupa passphrase?")}
      </button>
    </form>
  );
}
