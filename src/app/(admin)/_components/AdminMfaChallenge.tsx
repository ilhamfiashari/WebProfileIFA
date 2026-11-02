"use client";

import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { useCountdown } from "@/lib/useCountdown";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { useEffect, useRef, useState } from "react";
import { AdminApiError, adminFetch, errorMessage } from "../_lib/admin-fetch";
import { OtpInput } from "./OtpInput";
import { RecoveryCodeForm } from "./RecoveryCodeForm";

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
      const result = await adminFetch<{ expiresInSeconds?: number } | null>(
        "/api/admin/mfa/otp/send",
        { method: "POST" },
      );
      setSent(true);
      setCooldown(60);
      setCode("");
      countdown.restart(result?.expiresInSeconds ?? 600);
      setFocusKey((value) => value + 1);
    } catch (caught) {
      if (caught instanceof AdminApiError && caught.retryAfterSeconds) {
        setCooldown(caught.retryAfterSeconds);
      }
      setError(t(errorMessage(caught)));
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
      await adminFetch(path, { method: "POST", body: { code: value } });
      // Navigation follows; the guard stays set so nothing can fire twice.
      onVerified();
    } catch (caught) {
      setError(t(errorMessage(caught)));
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

  const showRecovery = () => {
    setError("");
    setUseRecovery(true);
  };

  const recoveryLink = (
    <button
      type="button"
      onClick={showRecovery}
      disabled={busy}
      className="text-center text-sm font-medium text-brand-500 hover:text-brand-600 disabled:cursor-not-allowed disabled:text-gray-400"
    >
      {t("Use a recovery code")}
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
          if (code.length === 6) void submitCode("/api/admin/mfa/totp/verify", code);
        }}
        className="flex flex-col gap-5"
      >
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
          onComplete={(value) => void submitCode("/api/admin/mfa/totp/verify", value)}
          error={Boolean(error)}
          disabled={busy}
          autoFocus
          focusKey={focusKey}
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
        {recoveryLink}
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
        {recoveryLink}
      </div>
    );
  }

  const expired = sent && countdown.expired;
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
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (code.length === 6 && !expired) void submitCode("/api/admin/mfa/otp/verify", code);
          }}
          className="flex flex-col gap-4"
        >
          <OtpInput
            id="admin-mfa-code"
            value={code}
            onChange={(value) => {
              setCode(value);
              if (error) setError("");
            }}
            onComplete={(value) => {
              if (!expired) void submitCode("/api/admin/mfa/otp/verify", value);
            }}
            error={Boolean(error)}
            disabled={busy || expired}
            autoFocus
            focusKey={focusKey}
            aria-label={t("6-digit code")}
          />
          {expired ? (
            <p className="text-center text-sm text-error-600 dark:text-error-400">
              {t("Code expired. Send a new code.")}
            </p>
          ) : (
            <p className="text-center text-sm text-gray-500 dark:text-gray-400">
              {t("Code valid for {time}", { time: countdown.label })}
            </p>
          )}
          {error && <Alert variant="error" title={t("Couldn't verify")} message={error} />}
          <Button
            type="submit"
            className="w-full"
            size="sm"
            loading={busy}
            disabled={code.length !== 6 || expired}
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
      {recoveryLink}
    </div>
  );
}
