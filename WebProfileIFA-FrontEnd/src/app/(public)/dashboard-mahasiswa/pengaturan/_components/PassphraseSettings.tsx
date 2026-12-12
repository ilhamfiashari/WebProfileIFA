"use client";

import { KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { buttonVariants } from "../../../_components/ui/button";
import { cn } from "../../../_lib/utils";
import { type MfaState, type PassphraseStatus, formatDate } from "../types";
import { PassphraseForm } from "./PassphraseForm";
import { PassphraseReset } from "./PassphraseReset";
import { SettingsRow } from "./SettingsRow";
import { useLocale, useT } from "@/i18n/client";

type Mode = "idle" | "form" | "reset";

/**
 * The account passphrase: Google is the only way to sign in, so this is the
 * "something you know" that, together with MFA, guards changes to MFA.
 */
export function PassphraseSettings({
  initial,
  email,
  mfa,
}: {
  initial: PassphraseStatus;
  email: string;
  mfa: Pick<MfaState, "method" | "maskedEmail">;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("idle");
  // What this card itself just saved; before that, whatever the page loaded
  // with (which also follows a passphrase created from the MFA dialog).
  const [local, setLocal] = useState<PassphraseStatus | null>(null);
  const [notice, setNotice] = useState("");
  const status = local ?? initial;

  const finish = (updatedAt: string, message: string) => {
    setLocal({ set: true, updatedAt });
    setNotice(message);
    setMode("idle");
    router.refresh();
  };

  const description = status.set
    ? status.updatedAt
      ? t("Diperbarui {tanggal}", { tanggal: formatDate(locale, status.updatedAt) })
      : t("Sudah dibuat")
    : t("Belum dibuat");

  return (
    <div className="grid gap-3">
      <p className="px-1 text-sm text-muted-foreground">
        {t(
          "Passphrase dipakai untuk memastikan perubahan keamanan (seperti mengubah MFA) benar-benar dilakukan olehmu. Login tetap lewat Google.",
        )}
      </p>

      <div>
        <SettingsRow
          icon={KeyRound}
          title={t("Passphrase verifikasi")}
          description={description}
          trailing={
            mode === "idle" ? (
              <button
                type="button"
                onClick={() => {
                  setNotice("");
                  setMode("form");
                }}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                {status.set ? t("Ubah") : t("Buat")}
              </button>
            ) : undefined
          }
        />

        {mode === "form" && (
          <div className="mt-1 grid gap-3 rounded-xl bg-muted/40 p-4">
            <PassphraseForm
              email={email}
              method={mfa.method}
              maskedEmail={mfa.maskedEmail}
              submitLabel={status.set ? t("Simpan passphrase") : t("Buat passphrase")}
              onSaved={({ updatedAt }) =>
                finish(updatedAt, status.set ? t("Passphrase diubah.") : t("Passphrase dibuat."))
              }
              onCancel={() => setMode("idle")}
            />
            {status.set && (
              <button
                type="button"
                onClick={() => setMode("reset")}
                className="justify-self-start text-sm font-medium text-primary hover:underline"
              >
                {t("Lupa passphrase?")}
              </button>
            )}
          </div>
        )}

        {mode === "reset" && (
          <div className="mt-1 grid gap-3 rounded-xl bg-muted/40 p-4">
            <p className="text-sm font-medium text-foreground">{t("Atur ulang passphrase")}</p>
            <PassphraseReset
              email={email}
              method={mfa.method}
              maskedEmail={mfa.maskedEmail}
              onDone={({ updatedAt }) => finish(updatedAt, t("Passphrase berhasil diatur ulang."))}
              onCancel={() => setMode("idle")}
            />
          </div>
        )}
      </div>

      <div aria-live="polite">
        {notice && <p className="px-1 text-sm text-emerald-600">{notice}</p>}
      </div>
    </div>
  );
}
