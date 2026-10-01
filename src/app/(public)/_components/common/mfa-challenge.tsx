"use client";

import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { KeyRound, Mail, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

import { accountFetch, errorMessage, AccountApiError } from "../../_lib/account-fetch";
import { cn } from "../../_lib/utils";
import { buttonVariants } from "../ui/button";
import { Input } from "../ui/input";
import { useT } from "@/i18n/client";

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

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const sendCode = async () => {
    setBusy(true);
    setError("");
    try {
      await accountFetch("/api/auth/mfa/otp/send", { method: "POST" });
      setSent(true);
      setCooldown(60);
    } catch (caught) {
      if (caught instanceof AccountApiError && caught.retryAfterSeconds) {
        setCooldown(caught.retryAfterSeconds);
      }
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await accountFetch("/api/auth/mfa/otp/verify", { method: "POST", body: { code } });
      onVerified();
    } catch (caught) {
      setError(errorMessage(caught));
      setCode("");
      setBusy(false);
    }
  };

  const verifyTotp = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await accountFetch("/api/auth/mfa/totp/verify", { method: "POST", body: { code } });
      onVerified();
    } catch (caught) {
      setError(errorMessage(caught));
      setCode("");
      setBusy(false);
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

  if (method === "totp") {
    return (
      <form onSubmit={verifyTotp} className="grid gap-3">
        <p className="text-sm text-muted-foreground">
          {t("Masukkan kode 6 digit dari aplikasi authenticator kamu.")}
        </p>
        <Input
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="••••••"
          maxLength={6}
          aria-label={t("Kode verifikasi 6 digit")}
          className="text-center text-lg tracking-[0.5em]"
          autoFocus
          required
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
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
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
        <form onSubmit={verifyCode} className="grid gap-3">
          <Input
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="••••••"
            maxLength={6}
            aria-label={t("Kode verifikasi 6 digit")}
            className="text-center text-lg tracking-[0.5em]"
            autoFocus
            required
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={busy || code.length !== 6}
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
    </div>
  );
}
