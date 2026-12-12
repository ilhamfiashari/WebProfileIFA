"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useT } from "@/i18n/client";
import {
  MATERIAL_UNAVAILABLE_PARAM,
  type MaterialUnavailableReason,
  isMaterialUnavailableReason,
} from "@/lib/material-check";
import type { TFunction } from "@/i18n/translate";
import { cn } from "../../_lib/utils";
import { buttonVariants } from "../ui/button";
import { Icons } from "./icons";
import { onMaterialUnavailable, useReturnFocus } from "./material-unavailable-event";

type Content = {
  icon: "fileSearch" | "clock" | "key" | "wifiOff";
  tone: string;
  title: string;
  description: string;
  steps: string[];
};

function contentFor(reason: MaterialUnavailableReason, t: TFunction): Content {
  switch (reason) {
    case "unreleased":
      return {
        icon: "clock",
        tone: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
        title: t("Materi Belum Dibuka"),
        description: t("Materi ini sudah dijadwalkan, tetapi belum bisa diakses sekarang."),
        steps: [
          t("Lihat tanggal rilisnya di halaman pertemuan."),
          t("Muat ulang halaman setelah jadwal rilis tiba, lalu coba lagi."),
        ],
      };
    case "needs-code":
      return {
        icon: "key",
        tone: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
        title: t("Materi Perlu Kode Akses"),
        description: t("Materi ini dikunci dengan kode akses dari dosen atau asisten pengampu."),
        steps: [
          t("Muat ulang halaman, lalu tekan Masukkan Kode Akses."),
          t("Belum punya kodenya? Tanyakan ke dosen atau asisten pengampu."),
        ],
      };
    case "unavailable":
      return {
        icon: "wifiOff",
        tone: "bg-destructive/10 text-destructive",
        title: t("Materi Belum Bisa Dimuat"),
        description: t(
          "Server materi sedang tidak bisa dihubungi. Biasanya ini hanya berlangsung sebentar.",
        ),
        steps: [
          t("Periksa koneksi internet kamu."),
          t("Tunggu sebentar, muat ulang halaman, lalu coba buka materinya lagi."),
        ],
      };
    default:
      return {
        icon: "fileSearch",
        tone: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
        title: t("Materi Tidak Ditemukan"),
        description: t(
          "Berkas materi ini mungkin sudah dipindahkan, ditarik, atau belum diterbitkan.",
        ),
        steps: [
          t("Muat ulang halaman, lalu coba buka materinya sekali lagi."),
          t("Kembali ke daftar materi dan pilih pertemuan yang sama."),
        ],
      };
  }
}

/**
 * Explains why a material file couldn't be opened. Opens when the page is
 * loaded with ?download=notfound|unreleased|needs-code|unavailable (the file
 * routes redirect a browser here instead of answering with bare text) or when
 * a MaterialFileLink's pre-flight check fails. The flag is stripped from the
 * URL on mount so a reload doesn't reopen the dialog. "restricted" belongs to
 * DownloadRestrictedDialog.
 */
export function MaterialUnavailableDialog({ backHref = "/courses" }: { backHref?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<MaterialUnavailableReason>("notfound");
  const { remember, onCloseAutoFocus } = useReturnFocus();

  useEffect(() => {
    const url = new URL(window.location.href);
    const flag = url.searchParams.get(MATERIAL_UNAVAILABLE_PARAM);
    if (isMaterialUnavailableReason(flag)) {
      url.searchParams.delete(MATERIAL_UNAVAILABLE_PARAM);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      setReason(flag);
      setOpen(true);
    }
    return onMaterialUnavailable((next) => {
      if (!isMaterialUnavailableReason(next)) return;
      remember();
      setReason(next);
      setOpen(true);
    });
  }, [remember]);

  const content = contentFor(reason, t);
  const Icon = Icons[content.icon];

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 motion-reduce:animate-none!" />
        <Dialog.Content
          onCloseAutoFocus={onCloseAutoFocus}
          className="fixed left-1/2 top-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 gap-5 overflow-y-auto rounded-2xl border bg-background p-6 shadow-xl duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 motion-reduce:animate-none! sm:p-8"
        >
          <div className="flex items-start gap-4 pr-8">
            <span
              className={cn(
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
                content.tone,
              )}
            >
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <Dialog.Title className="text-xl font-bold text-foreground">
                {content.title}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {content.description}
              </Dialog.Description>
            </div>
          </div>

          <div className="rounded-xl bg-muted/60 p-4">
            <p className="text-sm font-semibold text-foreground">{t("Yang bisa kamu coba:")}</p>
            <ol className="mt-3 grid gap-3">
              {content.steps.map((step, index) => (
                <li key={step} className="flex items-start gap-3 text-sm text-foreground">
                  <Step n={index + 1} />
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
              <li className="flex items-start gap-3 text-sm text-foreground">
                <Step n={content.steps.length + 1} />
                <span className="pt-0.5">
                  {t("Kalau masih belum bisa, kabari dosen lewat")}{" "}
                  <Link
                    href="/contact"
                    className="font-medium text-primary underline underline-offset-4 hover:no-underline"
                  >
                    {t("halaman Kontak")}
                  </Link>
                  .
                </span>
              </li>
            </ol>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Link href={backHref} className={cn(buttonVariants(), "h-11 gap-2 rounded-lg")}>
              <Icons.course className="h-4 w-4" />
              {t("Kembali ke Daftar Materi")}
            </Link>
            <Dialog.Close className={cn(buttonVariants({ variant: "outline" }), "h-11 rounded-lg")}>
              {t("Tutup")}
            </Dialog.Close>
          </div>

          <Dialog.Close
            className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label={t("Close dialog")}
          >
            <Icons.close className="h-4 w-4" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Step({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold text-muted-foreground ring-1 ring-border"
    >
      {n}
    </span>
  );
}
