"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Check, Copy, Download, LifeBuoy, RefreshCw, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { buttonVariants } from "../../../_components/ui/button";
import { cn } from "../../../_lib/utils";
import { RECOVERY_CODE_COUNT } from "../types";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";

const FILE_NAME = "kode-pemulihan-ifa.txt";

/** Plain-text file body. msg() keeps it Indonesian in every locale: it is a keepsake, not UI. */
function fileContents(codes: string[]): string {
  const date = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  return [
    msg("Kode pemulihan IFA — dibuat {date}").replace("{date}", date),
    "",
    ...codes,
    "",
    msg("Tiap kode hanya bisa dipakai sekali."),
    "",
  ].join("\n");
}

/**
 * Shows freshly generated recovery codes exactly once. It can only be left
 * through the confirmation button: Escape and a click outside are ignored on
 * purpose, because the codes cannot be shown again. They live only in the
 * props/state of this component and are never written to storage.
 */
export function RecoveryCodesReveal({
  codes,
  onClose,
}: {
  codes: string[];
  /** Called once the student confirmed they saved the codes; drop them then. */
  onClose: () => void;
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const copyTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopyFailed(false);
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the codes are on screen and downloadable.
      setCopyFailed(true);
    }
  };

  const download = () => {
    const url = URL.createObjectURL(
      new Blob([fileContents(codes)], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const keep = (event: Event) => event.preventDefault();

  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-background/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          onEscapeKeyDown={keep}
          onPointerDownOutside={keep}
          onInteractOutside={keep}
          className="fixed left-1/2 top-1/2 z-[60] grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-2xl border bg-background p-6 shadow-xl duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:p-8"
        >
          <Dialog.Title className="text-xl font-bold text-foreground">
            {t("Simpan kode pemulihanmu")}
          </Dialog.Title>
          <Dialog.Description className="text-sm leading-relaxed text-muted-foreground">
            {t(
              "Pakai kode pemulihan untuk login kalau kamu kehilangan akses ke verifikasi kedua. Tiap kode hanya bisa dipakai sekali.",
            )}
          </Dialog.Description>

          <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>
              {t(
                "Kode ini hanya ditampilkan sekali. Simpan di tempat aman, misalnya pengelola kata sandi.",
              )}
            </p>
          </div>

          <ul className="grid grid-cols-2 gap-2 rounded-xl bg-muted/50 p-3">
            {codes.map((code) => (
              <li
                key={code}
                className="select-all rounded-lg bg-background px-3 py-2 text-center font-mono text-sm tracking-wider text-foreground"
              >
                {code}
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copy}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2")}
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span aria-live="polite">{copied ? t("Tersalin") : t("Salin")}</span>
            </button>
            <button
              type="button"
              onClick={download}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2")}
            >
              <Download className="h-4 w-4" />
              {t("Unduh .txt")}
            </button>
          </div>
          {copyFailed && (
            <p className="text-xs text-red-600">
              {t("Tidak bisa menyalin. Pilih kodenya secara manual atau unduh filenya.")}
            </p>
          )}

          <label className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
            <input
              type="checkbox"
              checked={saved}
              onChange={(event) => setSaved(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-primary"
            />
            <span>{t("Saya sudah menyimpan kode ini")}</span>
          </label>

          <button
            type="button"
            disabled={!saved}
            onClick={onClose}
            className={cn(buttonVariants({}), "w-full")}
          >
            {t("Saya sudah menyimpannya")}
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Recovery-code status inside the MFA dialog; only shown while MFA is on. */
export function RecoveryCodesPanel({
  remaining,
  busy,
  onRegenerate,
}: {
  remaining: number;
  busy: boolean;
  /** Generates a fresh set (goes through step-up when needed). */
  onRegenerate: () => void;
}) {
  const t = useT();
  const exhausted = remaining <= 0;
  const low = remaining <= 2;
  const Icon = low ? TriangleAlert : LifeBuoy;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4",
        low
          ? "border-amber-300/60 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30"
          : "border-border",
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <Icon
          className={cn(
            "mt-0.5 h-5 w-5 shrink-0",
            low ? "text-amber-600 dark:text-amber-400" : "text-foreground",
          )}
          aria-hidden
        />
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">{t("Kode pemulihan")}</p>
          <p
            className={cn(
              "text-xs",
              low ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground",
            )}
          >
            {exhausted
              ? t("Kode habis — buat ulang sekarang.")
              : t("{remaining} dari {total} kode tersisa", {
                  remaining,
                  total: RECOVERY_CODE_COUNT,
                })}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRegenerate}
        disabled={busy}
        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2")}
      >
        <RefreshCw className="h-4 w-4" />
        {t("Buat ulang kode")}
      </button>
    </div>
  );
}
