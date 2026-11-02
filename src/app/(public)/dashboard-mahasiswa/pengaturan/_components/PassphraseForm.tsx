"use client";

import { Check, Circle, Eye, EyeOff } from "lucide-react";
import { useId, useRef, useState } from "react";

import { Input } from "../../../_components/ui/input";
import { buttonVariants } from "../../../_components/ui/button";
import {
  accountFetch,
  errorMessage,
  isSessionEnded,
  isStepUpRequired,
  signOutAndGoToLogin,
  stepUpNeeds,
} from "../../../_lib/account-fetch";
import { cn } from "../../../_lib/utils";
import type { MfaMethod } from "../types";
import { StepUpPanel } from "./StepUpPanel";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";

export const PASSPHRASE_MIN = 12;
export const PASSPHRASE_MAX = 128;

/** Mirrors the backend's `validatePassphrase`; the server stays the authority. */
export function passphraseChecks(value: string, email: string) {
  const characters = Array.from(value);
  return {
    length: characters.length >= PASSPHRASE_MIN && characters.length <= PASSPHRASE_MAX,
    notEmail: value.length > 0 && value.trim().toLowerCase() !== email.trim().toLowerCase(),
    notRepeated: new Set(characters).size > 1,
  };
}

const STRENGTH = [
  { label: msg("Lemah"), bar: "bg-red-500", text: "text-red-600 dark:text-red-400" },
  { label: msg("Cukup"), bar: "bg-amber-500", text: "text-amber-600 dark:text-amber-400" },
  { label: msg("Kuat"), bar: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400" },
] as const;

/**
 * A rough guide, not a rule: length counts most, then how many kinds of
 * characters are mixed in. Returns 0 (empty) or a 1-4 score plus its look.
 * A passphrase that breaks any rule (too short, equal to the email, one
 * repeated character) always stays at the lowest level.
 */
export function passphraseStrength(value: string, email: string) {
  const length = Array.from(value).length;
  if (length === 0) return { score: 0, level: STRENGTH[0] };
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(value)).length;
  let points = 0;
  if (length >= PASSPHRASE_MIN) points += 1;
  if (length >= 16) points += 1;
  if (length >= 24) points += 1;
  if (kinds >= 2) points += 1;
  if (kinds >= 4) points += 1;
  const checks = passphraseChecks(value, email);
  const valid = checks.length && checks.notEmail && checks.notRepeated;
  const score = valid ? Math.max(1, Math.min(4, points)) : 1;
  return { score, level: score <= 1 ? STRENGTH[0] : score <= 3 ? STRENGTH[1] : STRENGTH[2] };
}

type FieldsProps = {
  email: string;
  value: string;
  confirm: string;
  onValue: (value: string) => void;
  onConfirm: (value: string) => void;
  disabled?: boolean;
  /** Focus the first field on mount. */
  autoFocus?: boolean;
  idPrefix: string;
};

/** New passphrase + confirmation, with the live rule checklist and strength meter. */
export function PassphraseFields({
  email,
  value,
  confirm,
  onValue,
  onConfirm,
  disabled,
  autoFocus,
  idPrefix,
}: FieldsProps) {
  const t = useT();
  const [show, setShow] = useState(false);
  const checks = passphraseChecks(value, email);
  const strength = passphraseStrength(value, email);
  const mismatch = confirm.length > 0 && confirm !== value;

  const rules: { ok: boolean; label: string }[] = [
    {
      ok: checks.length,
      label: t("{min}–{max} karakter", { min: PASSPHRASE_MIN, max: PASSPHRASE_MAX }),
    },
    { ok: checks.notEmail, label: t("Tidak sama dengan email kamu") },
    { ok: checks.notRepeated && value.length > 0, label: t("Bukan satu karakter yang diulang") },
  ];

  return (
    <div className="grid gap-4">
      <div className="grid gap-1.5">
        <label htmlFor={`${idPrefix}-new`} className="text-sm font-medium text-foreground">
          {t("Passphrase baru")}
        </label>
        <div className="relative">
          <Input
            id={`${idPrefix}-new`}
            type={show ? "text" : "password"}
            value={value}
            onChange={(event) => onValue(event.target.value)}
            autoComplete="new-password"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            autoFocus={autoFocus}
            disabled={disabled}
            maxLength={PASSPHRASE_MAX + 32}
            aria-describedby={`${idPrefix}-rules`}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShow((current) => !current)}
            aria-label={show ? t("Sembunyikan passphrase") : t("Tampilkan passphrase")}
            aria-pressed={show}
            className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <div className="mt-1 flex items-center gap-2" aria-live="polite">
          <div className="flex flex-1 gap-1" aria-hidden>
            {[1, 2, 3, 4].map((bar) => (
              <span
                key={bar}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  bar <= strength.score ? strength.level.bar : "bg-muted",
                )}
              />
            ))}
          </div>
          <span
            className={cn(
              "w-14 text-right text-xs font-medium",
              strength.score ? strength.level.text : "text-muted-foreground",
            )}
          >
            {strength.score ? t(strength.level.label) : ""}
          </span>
          <span className="sr-only">
            {strength.score
              ? t("Kekuatan passphrase: {level}", { level: t(strength.level.label) })
              : ""}
          </span>
        </div>

        <ul id={`${idPrefix}-rules`} className="grid gap-1 text-xs">
          {rules.map((rule) => (
            <li
              key={rule.label}
              className={cn(
                "flex items-center gap-2",
                rule.ok ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground",
              )}
            >
              {rule.ok ? (
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
              ) : (
                <Circle className="h-3.5 w-3.5 shrink-0" aria-hidden />
              )}
              <span>{rule.label}</span>
              <span className="sr-only">{rule.ok ? t("terpenuhi") : t("belum terpenuhi")}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={`${idPrefix}-confirm`} className="text-sm font-medium text-foreground">
          {t("Ulangi passphrase baru")}
        </label>
        <Input
          id={`${idPrefix}-confirm`}
          type={show ? "text" : "password"}
          value={confirm}
          onChange={(event) => onConfirm(event.target.value)}
          autoComplete="new-password"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          disabled={disabled}
          aria-invalid={mismatch}
          className={cn(mismatch && "border-destructive focus-visible:ring-destructive")}
        />
        {mismatch && (
          <p role="alert" className="text-xs text-red-600">
            {t("Passphrase belum sama.")}
          </p>
        )}
      </div>
    </div>
  );
}

/** True when the passphrase meets the rules and the confirmation matches. */
export function passphraseReady(value: string, confirm: string, email: string): boolean {
  const checks = passphraseChecks(value, email);
  return checks.length && checks.notEmail && checks.notRepeated && value === confirm;
}

type Props = {
  email: string;
  /** For the verification that creating/changing a passphrase may ask for. */
  method: MfaMethod;
  maskedEmail: string;
  /** Called after the passphrase is stored. The text is only for chaining a step-up. */
  onSaved: (result: { updatedAt: string; passphrase: string }) => void;
  onCancel?: () => void;
  submitLabel: string;
};

/**
 * Create or change the passphrase. The backend decides what proof it wants:
 * a first passphrase with MFA on needs the second factor, a change needs the
 * passphrase and the second factor. On a 403 the matching verification is
 * shown in place of the form, then the save is retried with the same input.
 */
export function PassphraseForm({
  email,
  method,
  maskedEmail,
  onSaved,
  onCancel,
  submitLabel,
}: Props) {
  const t = useT();
  const idPrefix = useId();
  const [value, setValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [need, setNeed] = useState<string[] | null>(null);
  const [stepUpKey, setStepUpKey] = useState(0);
  const submittingRef = useRef(false);

  const save = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await accountFetch<{ updatedAt: string }>("/api/user-account/passphrase", {
        method: "PUT",
        body: { passphrase: value },
      });
      onSaved({ updatedAt: result.updatedAt, passphrase: value });
      setValue("");
      setConfirm("");
    } catch (caught) {
      if (isSessionEnded(caught)) {
        await signOutAndGoToLogin();
        return;
      }
      if (isStepUpRequired(caught)) {
        setNeed(stepUpNeeds(caught));
        setStepUpKey((key) => key + 1);
      } else {
        setError(t(errorMessage(caught)));
      }
    } finally {
      setBusy(false);
      submittingRef.current = false;
    }
  };

  if (need) {
    return (
      <StepUpPanel
        key={stepUpKey}
        email={email}
        need={need}
        method={method}
        maskedEmail={maskedEmail}
        onDone={() => {
          setNeed(null);
          void save();
        }}
        onCancel={() => setNeed(null)}
      />
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (passphraseReady(value, confirm, email)) void save();
      }}
      className="grid gap-4"
    >
      <PassphraseFields
        email={email}
        value={value}
        confirm={confirm}
        onValue={(next) => {
          setValue(next);
          if (error) setError("");
        }}
        onConfirm={(next) => {
          setConfirm(next);
          if (error) setError("");
        }}
        disabled={busy}
        idPrefix={idPrefix}
      />
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || !passphraseReady(value, confirm, email)}
          className={cn(buttonVariants({ size: "sm" }), "min-w-32")}
        >
          {busy ? t("Menyimpan…") : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {t("Batal")}
          </button>
        )}
      </div>
    </form>
  );
}
