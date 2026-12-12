"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { Icons } from "../_components/common/icons";
import { buttonVariants } from "../_components/ui/button";
import { Input } from "../_components/ui/input";
import { Label } from "../_components/ui/label";
import { cn } from "../_lib/utils";

type Status = "idle" | "submitting" | "success";

const MIN_ANGKATAN = 2014;
const MAX_ANGKATAN = new Date().getFullYear() + 1;

/**
 * "Ajukan sebagai Mahasiswa Wali": the NIM comes from the campus email (the
 * server derives it again itself), so the student only adds their cohort and,
 * optionally, how many credits they have taken.
 */
export function PerwalianRegistrationDialog({ email, nim }: { email: string; nim: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [angkatan, setAngkatan] = useState("");
  const [sks, setSks] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const cohort = Number(angkatan);
    if (!Number.isInteger(cohort) || cohort < MIN_ANGKATAN || cohort > MAX_ANGKATAN) {
      setError(
        t("Angkatan harus antara {min} dan {max}.", { min: MIN_ANGKATAN, max: MAX_ANGKATAN }),
      );
      return;
    }
    if (sks.trim() && (!Number.isInteger(Number(sks)) || Number(sks) < 0 || Number(sks) > 200)) {
      setError(t("Jumlah SKS harus antara 0 dan 200."));
      return;
    }

    setStatus("submitting");
    setError("");
    try {
      const response = await fetch("/api/perwalian/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Email is omitted on purpose: the server uses the signed-in account's.
        body: JSON.stringify({
          angkatan: cohort,
          ...(sks.trim() ? { sks: Number(sks) } : {}),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
        throw new Error(t(message || "Pengajuan gagal dikirim."));
      }
      setStatus("success");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Pengajuan gagal dikirim."));
      setStatus("idle");
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          // A re-open after a finished or failed attempt starts fresh.
          setStatus("idle");
          setError("");
        }
      }}
    >
      <Dialog.Trigger asChild>
        <button type="button" className={cn(buttonVariants({ variant: "outline" }), "gap-2")}>
          {t("Ajukan sebagai Mahasiswa Wali")}
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border bg-background p-6 shadow-xl duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:p-8">
          <Dialog.Title className="text-xl font-bold text-foreground">
            {t("Ajukan Perwalian")}
          </Dialog.Title>

          {status === "success" ? (
            <>
              <Dialog.Description className="text-sm leading-relaxed text-muted-foreground">
                {t(
                  "Pengajuan kamu sudah dikirim. Kamu akan menerima email setelah pengajuan disetujui atau ditolak.",
                )}
              </Dialog.Description>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className={cn(buttonVariants({}), "w-full")}
                  onClick={() => window.location.reload()}
                >
                  {t("Tutup")}
                </button>
              </Dialog.Close>
            </>
          ) : (
            <form onSubmit={submit} className="grid gap-4">
              <Dialog.Description className="text-sm leading-relaxed text-muted-foreground">
                {t("NIM diambil otomatis dari email kampus yang sedang kamu pakai.")}
              </Dialog.Description>

              <div className="grid gap-1.5">
                <Label htmlFor="perwalian-email">{t("Email")}</Label>
                <Input id="perwalian-email" value={email} disabled readOnly />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="perwalian-nim">{t("NIM")}</Label>
                <Input id="perwalian-nim" value={nim} disabled readOnly />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="perwalian-angkatan">{t("Angkatan")}</Label>
                <Input
                  id="perwalian-angkatan"
                  type="number"
                  inputMode="numeric"
                  min={MIN_ANGKATAN}
                  max={MAX_ANGKATAN}
                  value={angkatan}
                  onChange={(event) => setAngkatan(event.target.value)}
                  placeholder={t("Contoh: 2023")}
                  required
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="perwalian-sks">{t("Jumlah SKS (opsional)")}</Label>
                <Input
                  id="perwalian-sks"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={200}
                  value={sks}
                  onChange={(event) => setSks(event.target.value)}
                  placeholder={t("Contoh: 72")}
                />
              </div>

              {error && <p className="text-sm text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={status === "submitting"}
                className={cn(buttonVariants({}), "w-full")}
              >
                {status === "submitting" ? t("Mengirim…") : t("Kirim Pengajuan")}
              </button>
            </form>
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
