"use client";

import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { useEffect, useState } from "react";
import { AdminApiError, adminFetch, errorMessage } from "../_lib/admin-fetch";
import { OtpInput } from "./OtpInput";

type Props = {
  method: "email_otp" | "passkey" | "totp";
  maskedEmail: string;
  /** Called once the backend has accepted the second factor. */
  onVerified: () => void;
};

/**
 * The second-factor prompt, shared by the sign-in screen and by the "verify
 * again" step in settings. The backend decides whether a success completes a
 * login or only unlocks sensitive changes; this just gathers the proof.
 */
export function AdminMfaChallenge({ method, maskedEmail, onVerified }: Props) {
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
      await adminFetch("/api/admin/mfa/otp/send", { method: "POST" });
      setSent(true);
      setCooldown(60);
    } catch (caught) {
      if (caught instanceof AdminApiError && caught.retryAfterSeconds) {
        setCooldown(caught.retryAfterSeconds);
      }
      setError(t(errorMessage(caught)));
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await adminFetch("/api/admin/mfa/otp/verify", { method: "POST", body: { code } });
      onVerified();
    } catch (caught) {
      setError(t(errorMessage(caught)));
      setCode("");
      setBusy(false);
    }
  };

  const verifyTotp = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await adminFetch("/api/admin/mfa/totp/verify", { method: "POST", body: { code } });
      onVerified();
    } catch (caught) {
      setError(t(errorMessage(caught)));
      setCode("");
      setBusy(false);
    }
  };

  const verifyPasskey = async () => {
    setBusy(true);
    setError("");
    try {
      const optionsJSON = await adminFetch<
        Parameters<typeof startAuthentication>[0]["optionsJSON"]
      >("/api/admin/mfa/passkey/options", { method: "POST" });
      const response = await startAuthentication({ optionsJSON });
      await adminFetch("/api/admin/mfa/passkey/verify", { method: "POST", body: { response } });
      onVerified();
    } catch (caught) {
      setError(t(errorMessage(caught, "Passkey verification failed.")));
      setBusy(false);
    }
  };

  if (method === "totp") {
    return (
      <form onSubmit={verifyTotp} className="flex flex-col gap-5">
        <p className="text-center text-sm text-gray-500 dark:text-gray-400">
          {t("Enter the 6-digit code from your authenticator app.")}
        </p>
        <OtpInput
          id="admin-mfa-totp-code"
          value={code}
          onChange={(value) => {
            setCode(value);
            if (error) setError("");
          }}
          error={Boolean(error)}
          disabled={busy}
          autoFocus
          aria-label={t("6-digit code")}
        />
        {error && <Alert variant="error" title={t("Couldn't verify")} message={error} />}
        <Button
          type="submit"
          className="w-full"
          size="sm"
          loading={busy}
          disabled={code.length !== 6}
        >
          {t("Verify")}
        </Button>
      </form>
    );
  }

  if (method === "passkey") {
    const supported = typeof window === "undefined" ? true : browserSupportsWebAuthn();
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t("Use Face ID, your fingerprint, or your device PIN with the passkey you registered.")}
        </p>
        {!supported && (
          <Alert
            variant="error"
            title={t("Not supported")}
            message={t("This browser doesn't support passkeys.")}
          />
        )}
        {error && <Alert variant="error" title={t("Couldn't verify")} message={error} />}
        <Button
          className="w-full"
          size="sm"
          onClick={verifyPasskey}
          loading={busy}
          disabled={!supported}
        >
          {t("Verify with passkey")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-center text-sm text-gray-500 dark:text-gray-400">
        {t("We'll send a 6-digit code to {email}.", { email: maskedEmail })}
      </p>
      {!sent ? (
        <>
          {error && <Alert variant="error" title={t("Couldn't send code")} message={error} />}
          <Button
            className="w-full"
            size="sm"
            onClick={sendCode}
            loading={busy}
            disabled={cooldown > 0}
          >
            {cooldown > 0 ? t("Wait {cooldown}s", { cooldown }) : t("Send code")}
          </Button>
        </>
      ) : (
        <form onSubmit={verifyCode} className="flex flex-col gap-4">
          <OtpInput
            id="admin-mfa-code"
            value={code}
            onChange={(value) => {
              setCode(value);
              if (error) setError("");
            }}
            error={Boolean(error)}
            disabled={busy}
            autoFocus
            aria-label={t("6-digit code")}
          />
          {error && <Alert variant="error" title={t("Couldn't verify")} message={error} />}
          <Button
            type="submit"
            className="w-full"
            size="sm"
            loading={busy}
            disabled={code.length !== 6}
          >
            {t("Verify")}
          </Button>
          <button
            type="button"
            onClick={sendCode}
            disabled={busy || cooldown > 0}
            className="text-sm font-medium text-brand-500 hover:text-brand-600 disabled:cursor-not-allowed disabled:text-gray-400"
          >
            {cooldown > 0 ? t("Resend code ({cooldown})", { cooldown }) : t("Resend code")}
          </button>
        </form>
      )}
    </div>
  );
}
