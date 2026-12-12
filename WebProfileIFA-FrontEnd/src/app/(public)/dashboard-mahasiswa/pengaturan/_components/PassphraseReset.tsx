"use client";

import { Mail } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { MfaChallenge } from "../../../_components/common/mfa-challenge";
import { OtpInput } from "../../../_components/common/otp-input";
import { buttonVariants } from "../../../_components/ui/button";
import {
  AccountApiError,
  accountFetch,
  errorMessage,
  isSessionEnded,
  isStepUpRequired,
  signOutAndGoToLogin,
  stepUpNeeds,
} from "../../../_lib/account-fetch";
import { cn } from "../../../_lib/utils";
import type { MfaMethod } from "../types";
import { PassphraseFields, passphraseReady } from "./PassphraseForm";
import { useT } from "@/i18n/client";
import { useCountdown } from "@/lib/useCountdown";

type Props = {
  email: string;
  method: MfaMethod;
  maskedEmail: string;
  /** `passphrase` is the new text, for chaining a step-up; keep it in memory only. */
  onDone: (result: { updatedAt: string; passphrase: string }) => void;
  onCancel: () => void;
};

/**
 * "Lupa passphrase?": a code goes to the account's email, and together with a
 * new passphrase it replaces the old one. Accounts with an authenticator app
 * or passkey are also asked for that factor (the backend answers 403 with
 * need ["mfa"]); the reset is retried afterwards with the same input.
 */
export function PassphraseReset({ email, method, maskedEmail, onDone, onCancel }: Props) {
  const t = useT();
  const idPrefix = useId();
  const [sent, setSent] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [focusKey, setFocusKey] = useState(0);
  const [need, setNeed] = useState<string[] | null>(null);
  const countdown = useCountdown(null);
  // Held from the moment a code goes out until it is rejected, so Enter, a
  // paste and the last digit's auto-submit can never send the same code twice.
  const submittingRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const sendCode = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await accountFetch<{
        expiresInSeconds?: number;
        resendAfterSeconds?: number;
      } | null>("/api/user-account/passphrase/reset/send", { method: "POST" });
      setSent(true);
      setCooldown(result?.resendAfterSeconds ?? 60);
      setCode("");
      countdown.restart(result?.expiresInSeconds ?? 600);
      setFocusKey((value) => value + 1);
    } catch (caught) {
      if (isSessionEnded(caught)) {
        await signOutAndGoToLogin();
        return;
      }
      if (caught instanceof AccountApiError && caught.retryAfterSeconds) {
        setCooldown(caught.retryAfterSeconds);
      }
      setError(t(errorMessage(caught)));
    } finally {
      setBusy(false);
    }
  };

  const complete = async (value: string) => {
    if (submittingRef.current) return;
    if (!passphraseReady(passphrase, confirm, email)) {
      setError(t("Isi passphrase baru dulu, lalu masukkan kodenya."));
      return;
    }
    submittingRef.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await accountFetch<{ updatedAt: string }>(
        "/api/user-account/passphrase/reset/complete",
        { method: "POST", body: { code: value, passphrase } },
      );
      // The guard stays set: the parent swaps this form out.
      const chosen = passphrase;
      setPassphrase("");
      setConfirm("");
      onDone({ updatedAt: result.updatedAt, passphrase: chosen });
    } catch (caught) {
      submittingRef.current = false;
      setBusy(false);
      if (isSessionEnded(caught)) {
        await signOutAndGoToLogin();
        return;
      }
      if (isStepUpRequired(caught)) {
        // Nothing was spent: the backend checks the second factor first.
        setNeed(stepUpNeeds(caught));
        return;
      }
      setError(t(errorMessage(caught)));
      setCode("");
      setFocusKey((key) => key + 1);
    }
  };

  // The reset only ever asks for the second factor (never the passphrase it
  // is replacing), and only for an authenticator app or passkey.
  if (need) {
    return (
      <div className="grid gap-4">
        {method !== "none" && method !== "email_otp" && need.includes("mfa") ? (
          <MfaChallenge
            method={method}
            maskedEmail={maskedEmail}
            onVerified={() => {
              setNeed(null);
              void complete(code);
            }}
          />
        ) : (
          <p role="alert" className="text-sm text-red-600">
            {t("Verifikasi belum bisa diselesaikan. Muat ulang halaman, lalu coba lagi.")}
          </p>
        )}
        <button
          type="button"
          onClick={() => setNeed(null)}
          className="justify-self-start text-sm font-medium text-primary hover:underline"
        >
          {t("Kembali")}
        </button>
      </div>
    );
  }

  const expired = sent && countdown.expired;

  if (!sent) {
    return (
      <div className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          {t("Kami akan mengirim kode 6 digit ke")}{" "}
          <span className="font-medium text-foreground">{maskedEmail}</span>.{" "}
          {t("Dengan kode itu kamu bisa membuat passphrase baru.")}
        </p>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={sendCode}
            disabled={busy || cooldown > 0}
            className={cn(buttonVariants({ size: "sm" }), "gap-2")}
          >
            <Mail className="h-4 w-4" />
            {busy
              ? t("Mengirim…")
              : cooldown > 0
                ? t("Tunggu {n} detik", { n: cooldown })
                : t("Kirim kode")}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {t("Batal")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (code.length === 6 && !expired) void complete(code);
      }}
      className="grid gap-4"
    >
      <p className="text-sm text-muted-foreground">
        {t("Kode 6 digit sudah dikirim ke")}{" "}
        <span className="font-medium text-foreground">{maskedEmail}</span>.{" "}
        {t("Buat passphrase baru, lalu masukkan kodenya.")}
      </p>

      <PassphraseFields
        email={email}
        value={passphrase}
        confirm={confirm}
        onValue={(next) => {
          setPassphrase(next);
          if (error) setError("");
        }}
        onConfirm={(next) => {
          setConfirm(next);
          if (error) setError("");
        }}
        disabled={busy}
        autoFocus
        idPrefix={idPrefix}
      />

      <div className="grid gap-2">
        <span className="text-sm font-medium text-foreground">{t("Kode verifikasi")}</span>
        <OtpInput
          id={`${idPrefix}-code`}
          value={code}
          onChange={(value) => {
            setCode(value);
            if (error) setError("");
          }}
          onComplete={(value) => {
            if (!expired) void complete(value);
          }}
          error={Boolean(error)}
          disabled={busy || expired}
          focusKey={focusKey}
          aria-label={t("Kode verifikasi 6 digit")}
        />
        {expired ? (
          <p className="text-center text-sm text-red-600">
            {t("Kode kedaluwarsa. Kirim ulang kode.")}
          </p>
        ) : (
          <p className="text-center text-xs text-muted-foreground">
            {t("Kode berlaku {time}", { time: countdown.label })}
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={
            busy || expired || code.length !== 6 || !passphraseReady(passphrase, confirm, email)
          }
          className={cn(buttonVariants({ size: "sm" }), "min-w-40")}
        >
          {busy ? t("Menyimpan…") : t("Atur ulang passphrase")}
        </button>
        <button
          type="button"
          onClick={sendCode}
          disabled={busy || cooldown > 0}
          className="text-sm font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
        >
          {cooldown > 0 ? t("Kirim ulang kode ({n})", { n: cooldown }) : t("Kirim ulang kode")}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {t("Batal")}
        </button>
      </div>
    </form>
  );
}
