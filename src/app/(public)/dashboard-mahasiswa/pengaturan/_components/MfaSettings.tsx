"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { startRegistration } from "@simplewebauthn/browser";
import { KeyRound, Lock, Mail, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Icons } from "../../../_components/common/icons";
import { MfaChallenge } from "../../../_components/common/mfa-challenge";
import { buttonVariants } from "../../../_components/ui/button";
import {
  AccountApiError,
  accountFetch,
  errorMessage,
  isStepUpRequired,
} from "../../../_lib/account-fetch";
import { cn } from "../../../_lib/utils";
import { type MfaMethod, type MfaState, formatDate } from "../types";
import { SettingsBadge, SettingsRow, SwitchIndicator } from "./SettingsRow";
import { useLocale, useT } from "@/i18n/client";
import { type TFunction, msg } from "@/i18n/translate";

type Step = "choose" | "verify";

const OPTIONS: {
  method: MfaMethod;
  title: string;
  icon: typeof Lock;
  description: (mfa: MfaState, t: TFunction) => string;
}[] = [
  {
    method: "none",
    title: msg("Nonaktif"),
    icon: Lock,
    description: (_mfa, t) => t("Login hanya dengan akun Google."),
  },
  {
    method: "email_otp",
    title: msg("OTP via Email"),
    icon: Mail,
    description: (mfa, t) =>
      t("Kode 6 digit dikirim ke {email} setiap login.", { email: mfa.maskedEmail }),
  },
  {
    method: "passkey",
    title: msg("Passkey"),
    icon: KeyRound,
    description: (mfa, t) =>
      t("Face ID, sidik jari, atau PIN perangkat (passkey terdaftar: {count}).", {
        count: mfa.passkeys.length,
      }),
  },
];

export function MfaSettings({ initial }: { initial: MfaState }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mfa, setMfa] = useState(initial);
  const [selected, setSelected] = useState<MfaMethod>(initial.method);
  const [step, setStep] = useState<Step>("choose");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // The action that hit "verify yourself again" first — replayed once the
  // visitor has done so.
  const retry = useRef<(() => Promise<void>) | null>(null);

  const enabled = mfa.method !== "none";

  const reset = () => {
    setSelected(mfa.method);
    setStep("choose");
    setError("");
    setNotice("");
    retry.current = null;
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (caught) {
      if (isStepUpRequired(caught)) {
        retry.current = action;
        setStep("verify");
      } else {
        setError(errorMessage(caught));
      }
    } finally {
      setBusy(false);
    }
  };

  const applyState = (next: MfaState) => {
    setMfa(next);
    router.refresh();
  };

  const save = () =>
    run(async () => {
      if (selected === "passkey" && mfa.passkeys.length === 0) {
        throw new AccountApiError(t("Tambahkan passkey terlebih dulu."), 400);
      }
      const next = await accountFetch<MfaState>("/api/user-account/mfa/method", {
        method: "PUT",
        body: { method: selected },
      });
      applyState(next);
      setSelected(next.method);
      setNotice(t("Pengaturan keamanan disimpan."));
    });

  const addPasskey = () =>
    run(async () => {
      const optionsJSON = await accountFetch<
        Parameters<typeof startRegistration>[0]["optionsJSON"]
      >("/api/user-account/mfa/passkey/registration-options", { method: "POST" });
      const response = await startRegistration({ optionsJSON });
      const next = await accountFetch<MfaState>(
        "/api/user-account/mfa/passkey/registration-verify",
        { method: "POST", body: { response } },
      );
      applyState(next);
      setNotice(t("Passkey ditambahkan."));
    });

  const removePasskey = (id: string) =>
    run(async () => {
      const next = await accountFetch<MfaState>(`/api/user-account/mfa/passkeys/${id}`, {
        method: "DELETE",
      });
      applyState(next);
      setNotice(t("Passkey dihapus."));
    });

  const onVerified = () => {
    setStep("choose");
    const action = retry.current;
    retry.current = null;
    if (action) void run(action);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <SettingsRow
        icon={ShieldCheck}
        title={t("Multi-Factor Authentication (MFA)")}
        description={
          enabled
            ? t("Aktif: {method}.", {
                method: mfa.method === "passkey" ? t("Passkey") : t("OTP via Email"),
              })
            : t("Tambahkan lapisan keamanan ekstra.")
        }
        chevron
        onClick={() => setOpen(true)}
        trailing={<SwitchIndicator checked={enabled} />}
      />

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-2xl border bg-background p-6 shadow-xl duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:p-8">
          <Dialog.Title className="text-2xl font-bold text-foreground">
            {t("Autentikasi Dua Faktor")}
          </Dialog.Title>

          {step === "verify" ? (
            <div className="grid gap-4">
              <Dialog.Description className="text-sm leading-relaxed text-muted-foreground">
                {t(
                  "Untuk mengubah pengaturan ini, verifikasi dulu dengan metode yang sedang aktif.",
                )}
              </Dialog.Description>
              {mfa.method !== "none" && (
                <MfaChallenge
                  method={mfa.method}
                  maskedEmail={mfa.maskedEmail}
                  onVerified={onVerified}
                />
              )}
              <button
                type="button"
                onClick={() => {
                  retry.current = null;
                  setStep("choose");
                }}
                className="justify-self-start text-sm font-medium text-primary hover:underline"
              >
                {t("Kembali")}
              </button>
            </div>
          ) : (
            <>
              <Dialog.Description className="text-sm leading-relaxed text-muted-foreground">
                {t(
                  "Bersifat pilihan. Bila diaktifkan, setelah akun Google Anda benar, Anda perlu satu langkah verifikasi tambahan saat login.",
                )}
              </Dialog.Description>

              {!mfa.available && (
                <p className="rounded-lg border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  {t("MFA tidak tersedia untuk akun ini.")}
                </p>
              )}

              <fieldset className="grid gap-3 border-0 p-0">
                <legend className="sr-only">{t("Metode verifikasi")}</legend>
                {OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const checked = selected === option.method;
                  const locked = !mfa.available && option.method !== "none";
                  return (
                    <div key={option.method}>
                      <label
                        className={cn(
                          "flex w-full cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition-colors has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                          checked
                            ? "border-primary bg-primary/5"
                            : "border-border hover:bg-accent/40",
                        )}
                      >
                        <input
                          type="radio"
                          name="mfa-method"
                          value={option.method}
                          checked={checked}
                          disabled={locked || busy}
                          onChange={() => setSelected(option.method)}
                          className="sr-only"
                        />
                        <span
                          className={cn(
                            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                            checked ? "border-primary" : "border-muted-foreground/50",
                          )}
                          aria-hidden
                        >
                          {checked && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
                        </span>
                        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-foreground" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2 text-base font-semibold text-foreground">
                            {t(option.title)}
                            {mfa.method === option.method && (
                              <SettingsBadge tone="success">{t("Aktif")}</SettingsBadge>
                            )}
                          </span>
                          <span className="block text-sm text-muted-foreground">
                            {option.description(mfa, t)}
                          </span>
                        </span>
                      </label>

                      {option.method === "passkey" && checked && (
                        <div className="mt-2 grid gap-2 rounded-xl bg-muted/40 p-3">
                          {mfa.passkeys.length === 0 && (
                            <p className="text-xs text-muted-foreground">
                              {t("Belum ada passkey. Tambahkan satu untuk perangkat ini.")}
                            </p>
                          )}
                          {mfa.passkeys.map((passkey) => (
                            <div
                              key={passkey.id}
                              className="flex items-center justify-between gap-3 text-sm"
                            >
                              <span className="min-w-0">
                                <span className="block truncate font-medium text-foreground">
                                  {passkey.deviceName || t("Passkey")}
                                </span>
                                <span className="block text-xs text-muted-foreground">
                                  {t("Ditambahkan {date}", {
                                    date: formatDate(locale, passkey.createdAt),
                                  })}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => removePasskey(passkey.id)}
                                disabled={busy}
                                aria-label={t("Hapus {name}", {
                                  name: passkey.deviceName || "passkey",
                                })}
                                className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-background hover:text-red-600 disabled:opacity-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={addPasskey}
                            disabled={busy}
                            className={cn(
                              buttonVariants({ variant: "outline", size: "sm" }),
                              "justify-self-start gap-2",
                            )}
                          >
                            <Plus className="h-4 w-4" />
                            {t("Tambah passkey")}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </fieldset>

              {error && (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              )}
              {notice && !error && <p className="text-sm text-emerald-600">{notice}</p>}

              <div className="flex items-center justify-end gap-3 pt-2">
                <Dialog.Close className="px-4 py-2 text-sm font-medium text-primary hover:underline">
                  {t("Tutup")}
                </Dialog.Close>
                <button
                  type="button"
                  onClick={save}
                  disabled={busy || selected === mfa.method}
                  className={cn(buttonVariants({}), "min-w-28")}
                >
                  {busy ? t("Menyimpan…") : t("Simpan")}
                </button>
              </div>
            </>
          )}

          <Dialog.Close
            className="absolute right-4 top-4 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label={t("Tutup dialog")}
          >
            <Icons.close className="h-4 w-4" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
