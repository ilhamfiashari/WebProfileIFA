"use client";

import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useLocale, useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { startRegistration } from "@simplewebauthn/browser";
import {
  Check,
  Copy,
  KeyRound,
  Mail,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { OtpInput } from "../../_components/OtpInput";
import {
  AdminApiError,
  adminFetch,
  errorMessage,
  isStepUpRequired,
  stepUpNeeds,
} from "../../_lib/admin-fetch";
import { RecoveryCodesPanel } from "./RecoveryCodesPanel";
import { RecoveryCodesReveal } from "./RecoveryCodesReveal";
import { StepUpPanel } from "./StepUpPanel";
import { type AdminMfaState, type MfaMethod, type TotpSetup, formatDate } from "./types";

const METHODS: {
  method: Exclude<MfaMethod, "none">;
  title: string;
  icon: typeof Mail;
}[] = [
  { method: "email_otp", title: msg("Email OTP"), icon: Mail },
  { method: "totp", title: msg("Authenticator App"), icon: Smartphone },
  { method: "passkey", title: msg("Passkey"), icon: KeyRound },
];

export function MfaCard({ initial }: { initial: AdminMfaState }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [mfa, setMfa] = useState(initial);
  const [enabled, setEnabled] = useState(initial.method !== "none");
  const [selected, setSelected] = useState<Exclude<MfaMethod, "none">>(
    initial.method === "none" ? "email_otp" : initial.method,
  );
  const [verifying, setVerifying] = useState(false);
  // Which parts of the step-up are missing, and a counter that remounts the
  // panel when a replay comes back asking for something different.
  const [need, setNeed] = useState<string[]>([]);
  const [stepUpRound, setStepUpRound] = useState(0);
  // Fresh recovery codes, held only until the admin confirms they saved them.
  const [revealCodes, setRevealCodes] = useState<string[] | null>(null);
  const [totpFocusKey, setTotpFocusKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [totpSetup, setTotpSetup] = useState<TotpSetup | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [secretCopied, setSecretCopied] = useState(false);
  // The action that hit "verify yourself again" — replayed once they have.
  const retry = useRef<(() => Promise<void>) | null>(null);
  // Guards the TOTP confirm so Enter, paste and auto-submit never send a code twice.
  const totpSubmittingRef = useRef(false);

  const target: MfaMethod = enabled ? selected : "none";
  const dirty = target !== mfa.method;
  const describe = (method: MfaMethod) =>
    method === "email_otp"
      ? t("Email OTP ({email})", { email: mfa.maskedEmail ?? t("admin email") })
      : method === "totp"
        ? t("Authenticator App")
        : t("Passkey");

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (caught) {
      if (isStepUpRequired(caught)) {
        retry.current = action;
        const asked = stepUpNeeds(caught);
        setNeed(
          asked.length > 0 ? asked : mfa.method === "none" ? ["passphrase"] : ["passphrase", "mfa"],
        );
        setStepUpRound((round) => round + 1);
        setVerifying(true);
      } else {
        setError(t(errorMessage(caught)));
      }
    } finally {
      setBusy(false);
    }
  };

  const applyState = (next: AdminMfaState) => {
    setMfa(next);
    setEnabled(next.method !== "none");
    if (next.method !== "none") setSelected(next.method);
    router.refresh();
  };

  const save = () =>
    run(async () => {
      if (target === "passkey" && mfa.passkeys.length === 0) {
        throw new AdminApiError(t("Add a passkey first."), 400);
      }
      if (target === "totp" && !mfa.totpEnabled) {
        throw new AdminApiError(t("Set up the authenticator app first."), 400);
      }
      const { recoveryCodes, ...next } = await adminFetch<
        AdminMfaState & { recoveryCodes?: string[] }
      >("/api/admin/security/mfa/method", {
        method: "PUT",
        body: { method: target },
      });
      applyState(next);
      // Turning MFA on from nothing hands out the first set, shown only now.
      if (recoveryCodes?.length) setRevealCodes(recoveryCodes);
      setNotice(next.method === "none" ? t("MFA turned off.") : t("MFA settings saved."));
    });

  const addPasskey = () =>
    run(async () => {
      const optionsJSON = await adminFetch<Parameters<typeof startRegistration>[0]["optionsJSON"]>(
        "/api/admin/security/mfa/passkey/registration-options",
        {
          method: "POST",
        },
      );
      const response = await startRegistration({ optionsJSON });
      const next = await adminFetch<AdminMfaState>(
        "/api/admin/security/mfa/passkey/registration-verify",
        { method: "POST", body: { response } },
      );
      setMfa(next);
      router.refresh();
      setNotice(t("Passkey added."));
    });

  const removePasskey = (id: string) =>
    run(async () => {
      const next = await adminFetch<AdminMfaState>(`/api/admin/security/mfa/passkeys/${id}`, {
        method: "DELETE",
      });
      setMfa(next);
      router.refresh();
      setNotice(t("Passkey removed."));
    });

  const startTotpSetup = () =>
    run(async () => {
      const setup = await adminFetch<TotpSetup>("/api/admin/security/mfa/totp/setup", {
        method: "POST",
      });
      setTotpSetup(setup);
      setTotpCode("");
      setSecretCopied(false);
    });

  const confirmTotp = async (code: string) => {
    if (totpSubmittingRef.current || !totpSetup) return;
    totpSubmittingRef.current = true;
    let connected = false;
    await run(async () => {
      const next = await adminFetch<AdminMfaState>("/api/admin/security/mfa/totp/confirm", {
        method: "POST",
        body: { secret: totpSetup.secret, code },
      });
      connected = true;
      setMfa(next);
      router.refresh();
      setTotpSetup(null);
      setTotpCode("");
      setNotice(t("Authenticator app connected."));
    });
    if (!connected) {
      // A rejected (or step-up-blocked) code is retyped from empty boxes.
      setTotpCode("");
      setTotpFocusKey((key) => key + 1);
    }
    totpSubmittingRef.current = false;
  };

  const regenerateCodes = () =>
    run(async () => {
      const result = await adminFetch<{
        recoveryCodes: string[];
        state: AdminMfaState;
      }>("/api/admin/security/mfa/recovery-codes/regenerate", {
        method: "POST",
      });
      setMfa(result.state);
      router.refresh();
      setRevealCodes(result.recoveryCodes);
    });

  const copySecret = async () => {
    if (!totpSetup) return;
    try {
      await navigator.clipboard.writeText(totpSetup.secret);
      setSecretCopied(true);
      window.setTimeout(() => setSecretCopied(false), 1500);
    } catch {
      // Clipboard access can be blocked (permissions, insecure context); the
      // key is still shown on screen to copy by hand.
    }
  };

  const resetTotp = () =>
    run(async () => {
      const next = await adminFetch<AdminMfaState>("/api/admin/security/mfa/totp", {
        method: "DELETE",
      });
      setMfa(next);
      router.refresh();
      setTotpSetup(null);
      setNotice(t("Authenticator app reset. Set it up again whenever you're ready."));
    });

  const onVerified = () => {
    setVerifying(false);
    const action = retry.current;
    retry.current = null;
    if (action) void run(action);
  };

  return (
    <div className="flex flex-col gap-4">
      {verifying ? (
        <StepUpPanel
          key={stepUpRound}
          need={need}
          method={mfa.method}
          maskedEmail={mfa.maskedEmail}
          onDone={onVerified}
          onCancel={() => {
            retry.current = null;
            setVerifying(false);
          }}
        />
      ) : (
        <>
          <div className="flex items-center gap-4 rounded-xl bg-brand-50 p-4 dark:bg-brand-500/10">
            <ShieldCheck className="h-9 w-9 shrink-0 text-brand-500" aria-hidden />
            <div>
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {t("Stronger account security")}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t(
                  "Protect your account from unauthorized access by asking for a second verification step after your password or Google sign-in.",
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span>
              <span
                id="admin-mfa-toggle-label"
                className="block text-sm font-medium text-gray-800 dark:text-white/90"
              >
                {t("Enable MFA")}
              </span>
              <span className="block text-xs text-gray-500 dark:text-gray-400">
                {t("Receive a second verification step when signing in.")}
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-labelledby="admin-mfa-toggle-label"
              disabled={busy}
              onClick={() => setEnabled((value) => !value)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                enabled ? "bg-brand-500" : "bg-gray-200 dark:bg-white/10"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  enabled ? "translate-x-[22px]" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>

          {enabled && (
            <fieldset className="flex flex-col gap-2 border-0 p-0">
              <legend className="mb-1 text-sm font-medium text-gray-800 dark:text-white/90">
                {t("Authentication method")}
              </legend>
              {METHODS.map(({ method, title, icon: Icon }) => (
                <div key={method}>
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${
                      selected === method
                        ? "border-brand-500 bg-brand-50/50 dark:bg-brand-500/10"
                        : "border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/3"
                    }`}
                  >
                    <input
                      type="radio"
                      name="admin-mfa-method"
                      value={method}
                      checked={selected === method}
                      disabled={busy}
                      onChange={() => setSelected(method)}
                      className="mt-1 accent-brand-500"
                    />
                    <Icon
                      className="mt-0.5 h-5 w-5 shrink-0 text-gray-600 dark:text-gray-300"
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-gray-800 dark:text-white/90">
                        {title}
                        {mfa.method === method && (
                          <span className="rounded-full bg-success-50 px-2 py-0.5 text-xs text-success-600 dark:bg-success-500/15 dark:text-success-500">
                            {t("Active")}
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        {method === "email_otp"
                          ? t("Receive a 6-digit code at {v}.", {
                              v: mfa.maskedEmail ?? "your admin email",
                            })
                          : method === "totp"
                            ? t(
                                "Use a 6-digit code from Google Authenticator, Microsoft Authenticator or Authy.",
                              )
                            : t(
                                "Use Face ID, fingerprint or device PIN (passkeys registered: {length}).",
                                { length: mfa.passkeys.length },
                              )}
                      </span>
                    </span>
                  </label>

                  {method === "totp" && selected === "totp" && (
                    <div className="mt-2 flex flex-col gap-3 rounded-xl bg-gray-50 p-3 dark:bg-white/3">
                      {totpSetup ? (
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();
                            if (totpCode.length === 6) void confirmTotp(totpCode);
                          }}
                          className="flex flex-col gap-3"
                        >
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {t(
                              "Scan this QR code with your authenticator app, then enter the 6-digit code it shows.",
                            )}
                          </p>
                          <div className="flex flex-wrap items-start gap-4">
                            {/* eslint-disable-next-line @next/next/no-img-element -- generated data: URI, not a project asset */}
                            <img
                              src={totpSetup.qrDataUrl}
                              alt={t("QR code for the authenticator app")}
                              className="h-40 w-40 rounded-lg border border-gray-200 bg-white p-2 dark:border-gray-800"
                            />
                            <div className="min-w-0">
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {t("Can't scan? Enter this key manually:")}
                              </p>
                              <button
                                type="button"
                                onClick={copySecret}
                                title={t("Copy")}
                                className="mt-1 flex items-center gap-2 break-all rounded-lg bg-white px-2 py-1 font-mono text-xs text-gray-800 transition hover:bg-gray-100 dark:bg-gray-900 dark:text-white/90 dark:hover:bg-gray-800"
                              >
                                <span className="break-all">{totpSetup.secret}</span>
                                {secretCopied ? (
                                  <Check className="h-3.5 w-3.5 shrink-0 text-success-500" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                                )}
                              </button>
                              {secretCopied && (
                                <p className="mt-0.5 text-xs text-success-600 dark:text-success-500">
                                  {t("Copied!")}
                                </p>
                              )}
                            </div>
                          </div>
                          <OtpInput
                            id="admin-totp-code"
                            value={totpCode}
                            onChange={(value) => {
                              setTotpCode(value);
                              if (error) setError("");
                            }}
                            onComplete={(value) => void confirmTotp(value)}
                            error={Boolean(error)}
                            disabled={busy}
                            focusKey={totpFocusKey}
                            aria-label={t("6-digit code")}
                          />
                          <div className="flex gap-2">
                            <Button
                              type="submit"
                              size="sm"
                              loading={busy}
                              disabled={totpCode.length !== 6}
                            >
                              {t("Verify & Connect")}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => setTotpSetup(null)}
                            >
                              {t("Cancel")}
                            </Button>
                          </div>
                        </form>
                      ) : mfa.totpEnabled ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {t("Authenticator app connected.")}
                          </p>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={resetTotp}
                            disabled={busy}
                            startIcon={<RotateCcw className="h-4 w-4" />}
                          >
                            {t("Reset authenticator app")}
                          </Button>
                        </div>
                      ) : (
                        <div>
                          <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                            {t("Not set up yet.")}
                          </p>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={startTotpSetup}
                            disabled={busy}
                          >
                            {t("Set up authenticator app")}
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {method === "passkey" && selected === "passkey" && (
                    <div className="mt-2 flex flex-col gap-2 rounded-xl bg-gray-50 p-3 dark:bg-white/3">
                      {mfa.passkeys.length === 0 && (
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {t("No passkeys yet. Add one for this device.")}
                        </p>
                      )}
                      {mfa.passkeys.map((passkey) => (
                        <div key={passkey.id} className="flex items-center justify-between gap-3">
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-gray-800 dark:text-white/90">
                              {passkey.deviceName || t("Passkey")}
                            </span>
                            <span className="block text-xs text-gray-500 dark:text-gray-400">
                              {t("Added {date}", {
                                date: formatDate(passkey.createdAt, locale),
                              })}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => removePasskey(passkey.id)}
                            disabled={busy}
                            aria-label={t("Remove {v}", {
                              v: passkey.deviceName || "passkey",
                            })}
                            className="rounded-full p-2 text-gray-500 transition hover:bg-white hover:text-error-600 disabled:opacity-50 dark:hover:bg-gray-800"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                      <div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={addPasskey}
                          disabled={busy}
                          startIcon={<Plus className="h-4 w-4" />}
                        >
                          {t("Add passkey")}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </fieldset>
          )}

          {mfa.method !== "none" && mfa.recoveryCodesRemaining !== undefined && (
            <RecoveryCodesPanel
              remaining={mfa.recoveryCodesRemaining}
              busy={busy}
              onRegenerate={regenerateCodes}
            />
          )}

          {error && <Alert variant="error" title={t("Couldn't update MFA")} message={error} />}
          {notice && !error && <Alert variant="success" title={t("Done")} message={notice} />}

          <div className="flex items-center gap-3">
            <Button size="sm" onClick={save} loading={busy} disabled={!dirty}>
              {enabled ? t("Save MFA settings") : t("Turn off MFA")}
            </Button>
            {mfa.method !== "none" && (
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {t("Currently: {method}", { method: describe(mfa.method) })}
              </span>
            )}
          </div>
        </>
      )}
      {revealCodes && (
        <RecoveryCodesReveal codes={revealCodes} onClose={() => setRevealCodes(null)} />
      )}
    </div>
  );
}
