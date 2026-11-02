"use client";

import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { KeyRound, Mail, Smartphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { accountFetch, errorMessage, AccountApiError } from "../../_lib/account-fetch";
import { cn } from "../../_lib/utils";
import { buttonVariants } from "../ui/button";
import { OtpInput } from "./otp-input";
import { RecoveryCodeForm } from "./recovery-code-form";
import { useT } from "@/i18n/client";
import { useCountdown } from "@/lib/useCountdown";

type Props = {
  method: "email_otp" | "passkey" | "totp";
  maskedEmail: string;
  /** Called once the backend has accepted the second factor. */
  onVerified: () => void;
};

/**
 * The second-factor prompt, shared by the login screen and by the "verify
 * again" step in settings. The backend decides whether a success completes a
 * login or only unlocks sensitive changes; this component just gathers the
 * proof.
 */
export function MfaChallenge({ method, maskedEmail, onVerified }: Props) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [useRecovery, setUseRecovery] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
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
      const result = await accountFetch<{ expiresInSeconds?: number } | null>(
        "/api/auth/mfa/otp/send",
        { method: "POST" },
      );
      setSent(true);
      setCooldown(60);
      setCode("");
      countdown.restart(result?.expiresInSeconds ?? 600);
      setFocusKey((value) => value + 1);
    } catch (caught) {
      if (caught instanceof AccountApiError && caught.retryAfterSeconds) {
        setCooldown(caught.retryAfterSeconds);
      }
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (path: string, value: string) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    setError("");
    try {
      await accountFetch(path, { method: "POST", body: { code: value } });
      // Navigation follows; the guard stays set so nothing can fire twice.
      onVerified();
    } catch (caught) {
      setError(errorMessage(caught));
      setCode("");
      setBusy(false);
      setFocusKey((key) => key + 1);
      submittingRef.current = false;
    }
  };

  const verifyPasskey = async () => {
    setBusy(true);
    setError("");
    try {
      const optionsJSON = await accountFetch<
        Parameters<typeof startAuthentication>[0]["optionsJSON"]
      >("/api/auth/mfa/passkey/options", { method: "POST" });
      const response = await startAuthentication({ optionsJSON });
      await accountFetch("/api/auth/mfa/passkey/verify", { method: "POST", body: { response } });
      onVerified();
    } catch (caught) {
      setError(errorMessage(caught, "Verifikasi passkey gagal."));
      setBusy(false);
    }
  };

  const recoveryLink = (
    <button
      type="button"
      onClick={() => {
        setError("");
        setUseRecovery(true);
      }}
      disabled={busy}
      className="text-center text-sm font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
    >
      {t("Gunakan kode pemulihan")}
    </button>
  );

  if (useRecovery) {
    return (
      <RecoveryCodeForm
        onVerified={onVerified}
        onBack={() => {
          setError("");
          setUseRecovery(false);
        }}
      />
    );
  }

  if (method === "totp") {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (code.length === 6) void submitCode("/api/auth/mfa/totp/verify", code);
        }}
        className="grid gap-4"
      >
        <p className="text-center text-sm text-muted-foreground">
          {t("Masukkan kode 6 digit dari aplikasi authenticator kamu.")}
        </p>
        <OtpInput
          value={code}
          onChange={(value) => {
            setCode(value);
            if (error) setError("");
          }}
          onComplete={(value) => void submitCode("/api/auth/mfa/totp/verify", value)}
          error={Boolean(error)}
          disabled={busy}
          autoFocus
          focusKey={focusKey}
          aria-label={t("Kode verifikasi 6 digit")}
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={busy || code.length !== 6}
          className={cn(buttonVariants({}), "w-full gap-2")}
        >
          <Smartphone className="h-4 w-4" />
          {busy ? t("Memverifikasi…") : t("Verifikasi")}
        </button>
        {recoveryLink}
      </form>
    );
  }

  if (method === "passkey") {
    const supported = typeof window === "undefined" ? true : browserSupportsWebAuthn();
    return (
      <div className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          {t("Gunakan Face ID, sidik jari, atau PIN perangkat yang terdaftar sebagai passkey.")}
        </p>
        {!supported && (
          <p className="text-sm text-red-600">{t("Browser ini tidak mendukung passkey.")}</p>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="button"
          onClick={verifyPasskey}
          disabled={busy || !supported}
          className={cn(buttonVariants({}), "w-full gap-2")}
        >
          <KeyRound className="h-4 w-4" />
          {busy ? t("Menunggu perangkat…") : t("Verifikasi dengan passkey")}
        </button>
        {recoveryLink}
      </div>
    );
  }

  const expired = sent && countdown.expired;
  return (
    <div className="grid gap-4">
      <p className="text-center text-sm text-muted-foreground">
        {t("Kami akan mengirim kode 6 digit ke")}{" "}
        <span className="font-medium text-foreground">{maskedEmail}</span>.
      </p>
      {!sent ? (
        <>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="button"
            onClick={sendCode}
            disabled={busy || cooldown > 0}
            className={cn(buttonVariants({}), "w-full gap-2")}
          >
            <Mail className="h-4 w-4" />
            {busy
              ? t("Mengirim…")
              : cooldown > 0
                ? t("Tunggu {n} detik", { n: cooldown })
                : t("Kirim kode")}
          </button>
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (code.length === 6 && !expired) void submitCode("/api/auth/mfa/otp/verify", code);
          }}
          className="grid gap-4"
        >
          <OtpInput
            value={code}
            onChange={(value) => {
              setCode(value);
              if (error) setError("");
            }}
            onComplete={(value) => {
              if (!expired) void submitCode("/api/auth/mfa/otp/verify", value);
            }}
            error={Boolean(error)}
            disabled={busy || expired}
            autoFocus
            focusKey={focusKey}
            aria-label={t("Kode verifikasi 6 digit")}
          />
          {expired ? (
            <p className="text-center text-sm text-red-600">
              {t("Kode kedaluwarsa. Kirim ulang kode.")}
            </p>
          ) : (
            <p className="text-center text-sm text-muted-foreground">
              {t("Kode berlaku {time}", { time: countdown.label })}
            </p>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={busy || expired || code.length !== 6}
            className={cn(buttonVariants({}), "w-full")}
          >
            {busy ? t("Memverifikasi…") : t("Verifikasi")}
          </button>
          <button
            type="button"
            onClick={sendCode}
            disabled={busy || cooldown > 0}
            className="text-sm font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
          >
            {cooldown > 0 ? t("Kirim ulang kode ({n})", { n: cooldown }) : t("Kirim ulang kode")}
          </button>
        </form>
      )}
      {recoveryLink}
    </div>
  );
}
