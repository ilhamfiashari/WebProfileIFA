"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";

import { useT } from "@/i18n/client";
import { Icons } from "../../../../../_components/common/icons";
import { MaterialFileLink } from "../../../../../_components/common/material-file-link";
import { buttonVariants } from "../../../../../_components/ui/button";
import { Input } from "../../../../../_components/ui/input";
import { cn } from "../../../../../_lib/utils";

export function MaterialAccessGate({
  materialId,
  files,
}: {
  materialId: string;
  files: { url: string; label: string }[];
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [unlocked, setUnlocked] = useState(false);

  if (unlocked) {
    return (
      <div className="mt-6 flex flex-wrap gap-2">
        {files.map((file) => (
          <MaterialFileLink
            key={file.url}
            href={file.url}
            className={cn(buttonVariants(), "gap-2 rounded-lg")}
          >
            {file.label}
          </MaterialFileLink>
        ))}
      </div>
    );
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!code.trim()) return;
    setSubmitting(true);
    setError("");

    try {
      const response = await fetch(`/api/materials/${encodeURIComponent(materialId)}/verify-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.granted) {
        setError(t(data?.message || "Kode akses salah. Coba lagi."));
        return;
      }
      setUnlocked(true);
      setOpen(false);
      // Several files may now exist — opening each in a new tab automatically
      // would just get blocked as a popup, so show the list below instead
      // and let the visitor click through themselves.
    } catch {
      setError(t("Gagal memeriksa kode akses. Coba lagi."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className={cn(buttonVariants(), "mt-6 gap-2 rounded-lg")}>
          <Icons.key className="h-4 w-4" />
          {t("Masukkan Kode Akses")}
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border bg-background p-6 shadow-xl duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:p-8">
          <Dialog.Title className="text-xl font-bold text-foreground">
            {t("Kode Akses Materi")}
          </Dialog.Title>
          <Dialog.Description className="text-sm leading-relaxed text-muted-foreground">
            {t("Materi ini memerlukan kode akses. Tanyakan kode akses ke dosen/asisten pengampu.")}
          </Dialog.Description>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <Input
              autoFocus
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder={t("Contoh: DTD2026")}
              className="font-mono tracking-wide"
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <button
              type="submit"
              disabled={submitting || !code.trim()}
              className={cn(buttonVariants(), "gap-2 rounded-lg disabled:opacity-60")}
            >
              {submitting ? (
                <Icons.spinner className="h-4 w-4 animate-spin" />
              ) : (
                <Icons.download className="h-4 w-4" />
              )}
              {t("Buka Materi")}
            </button>
          </form>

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
