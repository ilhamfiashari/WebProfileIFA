"use client";

import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useLocale, useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { startRegistration } from "@simplewebauthn/browser";
import { KeyRound, Mail, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AdminMfaChallenge } from "../../_components/AdminMfaChallenge";
import { AdminApiError, adminFetch, errorMessage, isStepUpRequired } from "../../_lib/admin-fetch";
import { type AdminMfaState, type MfaMethod, formatDate } from "./types";

const METHODS: { method: Exclude<MfaMethod, "none">; title: string; icon: typeof Mail }[] = [
  { method: "email_otp", title: msg("Email OTP"), icon: Mail },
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // The action that hit "verify yourself again" — replayed once they have.
  const retry = useRef<(() => Promise<void>) | null>(null);

  const target: MfaMethod = enabled ? selected : "none";
  const dirty = target !== mfa.method;
  const describe = (method: MfaMethod) =>
    method === "email_otp"
      ? t("Email OTP ({email})", { email: mfa.maskedEmail ?? t("admin email") })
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
      const next = await adminFetch<AdminMfaState>("/api/admin/security/mfa/method", {
        method: "PUT",
        body: { method: target },
      });
      applyState(next);
      setNotice(next.method === "none" ? t("MFA turned off.") : t("MFA settings saved."));
    });

  const addPasskey = () =>
    run(async () => {
      const optionsJSON = await adminFetch<Parameters<typeof startRegistration>[0]["optionsJSON"]>(
        "/api/admin/security/mfa/passkey/registration-options",
        { method: "POST" },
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

  const onVerified = () => {
    setVerifying(false);
    const action = retry.current;
    retry.current = null;
    if (action) void run(action);
  };

  return (
    <div className="flex flex-col gap-4">
      {verifying && mfa.method !== "none" ? (
        <div className="flex flex-col gap-4 rounded-xl border border-gray-200 p-4 dark:border-gray-800">
          <p className="text-sm font-medium text-gray-800 dark:text-white/90">
            {t("Verify again to change this setting")}
          </p>
          <AdminMfaChallenge
            method={mfa.method}
            maskedEmail={mfa.maskedEmail ?? "your admin email"}
            onVerified={onVerified}
          />
          <button
            type="button"
            onClick={() => {
              retry.current = null;
              setVerifying(false);
            }}
            className="self-start text-sm font-medium text-brand-500 hover:text-brand-600"
          >
            {t("Back")}
          </button>
        </div>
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
                          : t(
                              "Use Face ID, fingerprint or device PIN (passkeys registered: {length}).",
                              { length: mfa.passkeys.length },
                            )}
                      </span>
                    </span>
                  </label>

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
                              {t("Added {date}", { date: formatDate(passkey.createdAt, locale) })}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => removePasskey(passkey.id)}
                            disabled={busy}
                            aria-label={t("Remove {v}", { v: passkey.deviceName || "passkey" })}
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
    </div>
  );
}
