"use client";

import Button from "@/components/ui/button/Button";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";
import { Check, Copy, Download, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Props = {
  codes: string[];
  /** Called once the admin confirmed they saved the codes; drop them then. */
  onClose: () => void;
};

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
 * Shows freshly generated recovery codes exactly once. The modal can only be
 * left through the confirmation button: Escape and a click on the backdrop are
 * ignored on purpose, because the codes cannot be shown again. They live only
 * in this component's props/state and are never written to storage.
 */
export function RecoveryCodesReveal({ codes, onClose }: Props) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const copyTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      window.clearTimeout(copyTimer.current);
      previous?.focus?.();
    };
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.key !== "Tab") return;
    // Keep keyboard focus inside the dialog.
    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
      "button:not([disabled]), input:not([disabled])",
    );
    if (!focusable?.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialogRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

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

  return (
    <div className="fixed inset-0 z-99999 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-recovery-title"
        aria-describedby="admin-recovery-desc"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className="my-auto w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-theme-lg outline-hidden dark:border-gray-800 dark:bg-gray-900"
      >
        <h2
          id="admin-recovery-title"
          className="text-lg font-semibold text-gray-800 dark:text-white/90"
        >
          {t("Save your recovery codes")}
        </h2>
        <p id="admin-recovery-desc" className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t(
            "Use a recovery code to sign in if you lose access to your second factor. Each code works only once.",
          )}
        </p>

        <div className="mt-4 flex items-start gap-2 rounded-lg bg-warning-50 p-3 text-xs text-warning-700 dark:bg-warning-500/15 dark:text-warning-300">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>
            {t(
              "These codes are shown only once. Store them somewhere safe, like a password manager.",
            )}
          </p>
        </div>

        <ul className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-gray-50 p-3 dark:bg-white/3">
          {codes.map((code) => (
            <li
              key={code}
              className="rounded-lg bg-white px-3 py-2 text-center font-mono text-sm tracking-wider text-gray-800 select-all dark:bg-gray-800 dark:text-white/90"
            >
              {code}
            </li>
          ))}
        </ul>

        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={copy}
            startIcon={
              copied ? <Check className="h-4 w-4 text-success-500" /> : <Copy className="h-4 w-4" />
            }
          >
            <span aria-live="polite">{copied ? t("Copied") : t("Copy")}</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={download}
            startIcon={<Download className="h-4 w-4" />}
          >
            {t("Download .txt")}
          </Button>
        </div>
        {copyFailed && (
          <p className="mt-2 text-xs text-error-600 dark:text-error-400">
            {t("Couldn't copy. Select the codes manually or download them.")}
          </p>
        )}

        <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm text-gray-700 dark:text-gray-300">
          <input
            type="checkbox"
            checked={saved}
            onChange={(event) => setSaved(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand-500"
          />
          <span>{t("I have saved these codes")}</span>
        </label>

        <Button className="mt-4 w-full" size="sm" disabled={!saved} onClick={onClose}>
          {t("I've saved them")}
        </Button>
      </div>
    </div>
  );
}
