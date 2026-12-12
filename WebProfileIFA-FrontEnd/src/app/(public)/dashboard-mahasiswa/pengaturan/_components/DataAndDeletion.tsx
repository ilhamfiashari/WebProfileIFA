"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icons } from "../../../_components/common/icons";
import { buttonVariants } from "../../../_components/ui/button";
import { Textarea } from "../../../_components/ui/textarea";
import { accountFetch, errorMessage } from "../../../_lib/account-fetch";
import { cn } from "../../../_lib/utils";
import { formatDate } from "../types";
import { SettingsBadge, SettingsRow } from "./SettingsRow";
import { useLocale, useT } from "@/i18n/client";

function DeleteAccountRow({
  request,
  canRequest,
}: {
  request: { id: string; createdAt: string } | null;
  canRequest: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await action();
      setOpen(false);
      setReason("");
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError("");
      }}
    >
      <SettingsRow
        icon={Trash2}
        title={t("Hapus Akun")}
        description={
          request
            ? t("Permintaan diajukan {date}, menunggu dosen pembimbing.", {
                date: formatDate(locale, request.createdAt),
              })
            : t("Ajukan permintaan penghapusan akun secara permanen.")
        }
        chevron
        disabled={!canRequest}
        onClick={() => setOpen(true)}
        trailing={request ? <SettingsBadge>{t("Menunggu")}</SettingsBadge> : undefined}
      />

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-2xl border bg-background p-6 shadow-xl duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:p-8">
          <Dialog.Title className="text-xl font-bold text-foreground">
            {request ? t("Permintaan Hapus Akun") : t("Ajukan Hapus Akun")}
          </Dialog.Title>
          <Dialog.Description className="text-sm leading-relaxed text-muted-foreground">
            {t(
              "Permintaan ini dikirim ke dosen pembimbing. Riwayat, dokumen, dan jadwal bimbingan adalah catatan akademik, jadi tidak terhapus otomatis. Dosen akan meninjau dan memprosesnya.",
            )}
          </Dialog.Description>

          {request ? (
            <p className="rounded-lg border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              {t(
                "Permintaan kamu diajukan pada {date} dan belum diproses. Kamu bisa membatalkannya kapan saja sebelum diproses.",
                { date: formatDate(locale, request.createdAt) },
              )}
            </p>
          ) : (
            <div className="grid gap-1.5">
              <label htmlFor="deletion-reason" className="text-sm font-medium text-foreground">
                {t("Alasan (opsional)")}
              </label>
              <Textarea
                id="deletion-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={500}
                rows={3}
              />
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3">
            <Dialog.Close className="px-4 py-2 text-sm font-medium text-primary hover:underline">
              {t("Tutup")}
            </Dialog.Close>
            {request ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  submit(() =>
                    accountFetch("/api/user-account/deletion-request", { method: "DELETE" }),
                  )
                }
                className={cn(buttonVariants({ variant: "outline" }))}
              >
                {busy ? t("Membatalkan…") : t("Batalkan Permintaan")}
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  submit(() =>
                    accountFetch("/api/user-account/deletion-request", {
                      method: "POST",
                      body: reason.trim() ? { reason: reason.trim() } : {},
                    }),
                  )
                }
                className={cn(buttonVariants({ variant: "destructive" }))}
              >
                {busy ? t("Mengirim…") : t("Ajukan Penghapusan")}
              </button>
            )}
          </div>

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

export function DataAndDeletion({
  deletionRequest,
  canRequestDeletion,
}: {
  deletionRequest: { id: string; createdAt: string } | null;
  canRequestDeletion: boolean;
}) {
  return <DeleteAccountRow request={deletionRequest} canRequest={canRequestDeletion} />;
}
