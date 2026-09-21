"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";

import { cn } from "../../_lib/utils";
import { buttonVariants } from "../ui/button";
import { Icons } from "./icons";
import { useT } from "@/i18n/client";

export function EnrolKeyDialog({ enrolKey }: { enrolKey: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(enrolKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable (e.g. insecure context) — the key is
      // still visible to select/copy manually, so this is non-fatal.
    }
  };

  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className={cn(buttonVariants({ variant: "outline", size: "lg" }), "gap-2 rounded-xl")}
        >
          <Icons.key className="h-4 w-4" />
          {t("Lihat Enrol Key LMS")}
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border bg-background p-6 shadow-xl duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:p-8">
          <Dialog.Title className="text-xl font-bold text-foreground">
            {t("Enrol Key LMS")}
          </Dialog.Title>
          <Dialog.Description className="text-sm leading-relaxed text-muted-foreground">
            {t(
              "Gunakan kode berikut untuk mendaftar (enrol) ke kelas LMS mata kuliah Keamanan dalam Perangkat Lunak.",
            )}
          </Dialog.Description>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-4 py-3">
            <span className="font-mono text-lg font-semibold tracking-wide text-foreground">
              {enrolKey}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted"
            >
              {copied ? t("Tersalin") : t("Salin")}
            </button>
          </div>

          <Dialog.Close
            className="absolute right-4 top-4 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label={t("Close dialog")}
          >
            <Icons.close className="h-4 w-4" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
