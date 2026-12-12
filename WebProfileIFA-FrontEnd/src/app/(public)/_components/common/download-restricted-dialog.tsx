"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";

import { useT } from "@/i18n/client";
import { cn } from "../../_lib/utils";
import { buttonVariants } from "../ui/button";
import { Icons } from "./icons";
import { onMaterialUnavailable, useReturnFocus } from "./material-unavailable-event";

const PARAM = "download";
const VALUE = "restricted";

/**
 * Opens when the page is loaded with ?download=restricted — the download
 * routes redirect here instead of answering with a bare text 403. The flag is
 * stripped from the URL on mount so a reload doesn't reopen the dialog. Also
 * opened by a MaterialFileLink click on a restricted account.
 */
export function DownloadRestrictedDialog({
  loginHref,
  email,
}: {
  loginHref: string;
  email?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { remember, onCloseAutoFocus } = useReturnFocus();

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get(PARAM) === VALUE) {
      url.searchParams.delete(PARAM);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      setOpen(true);
    }
    return onMaterialUnavailable((reason) => {
      if (reason !== VALUE) return;
      remember();
      setOpen(true);
    });
  }, [remember]);

  const domains = [
    { domain: "@if.itera.ac.id", label: t("Akun dosen/staf Program Studi Informatika ITERA") },
    { domain: "@student.itera.ac.id", label: t("Akun mahasiswa ITERA") },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          onCloseAutoFocus={onCloseAutoFocus}
          className="fixed left-1/2 top-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 gap-5 overflow-y-auto rounded-2xl border bg-background p-6 shadow-xl duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:p-8"
        >
          <div className="flex items-start gap-4 pr-8">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <Icons.lock className="h-6 w-6" />
            </span>
            <div>
              <Dialog.Title className="text-xl font-bold text-foreground">
                {t("Akses Unduhan Dibatasi")}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {t("Materi hanya dapat diunduh dengan akun institusi ITERA.")}
              </Dialog.Description>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-foreground sm:text-base">
            {t(
              "Untuk menjaga keamanan dan hak materi perkuliahan, unduhan hanya dapat dilakukan menggunakan akun resmi Program Studi Teknik Informatika ITERA atau akun mahasiswa ITERA.",
            )}
            {email && (
              <span className="mt-2 block text-sm text-muted-foreground">
                {t("Akun {email} tidak memiliki akses.", { email })}
              </span>
            )}
          </p>

          <ul className="grid gap-3 rounded-xl bg-muted/60 p-4">
            {domains.map((item) => (
              <li key={item.domain} className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
                  <Icons.check className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-foreground">{item.domain}</span>
                  <span className="block text-xs text-muted-foreground">{item.label}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="grid gap-3 sm:grid-cols-2">
            <a href={loginHref} className={cn(buttonVariants(), "gap-2 rounded-lg")}>
              <Icons.user className="h-4 w-4" />
              {t("Ganti Akun")}
            </a>
            <Dialog.Close className={cn(buttonVariants({ variant: "outline" }), "rounded-lg")}>
              {t("Kembali")}
            </Dialog.Close>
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
