"use client";

import { useLocale, useT } from "@/i18n/client";
import * as Dialog from "@radix-ui/react-dialog";
import { useState } from "react";

import { Icons } from "../../_components/common/icons";
import { buttonVariants } from "../../_components/ui/button";
import { Input } from "../../_components/ui/input";
import { Label } from "../../_components/ui/label";
import { Textarea } from "../../_components/ui/textarea";
import { cn } from "../../_lib/utils";

type Status = "idle" | "submitting" | "success";

export function RegistrationRequestDialog({ email }: { email: string }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [nim, setNim] = useState("");
  const [name, setName] = useState("");
  const [thesisTitle, setThesisTitle] = useState("");
  const [scheme, setScheme] = useState<"Reguler" | "Capstone" | "Teknologi Tepat Guna">("Reguler");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus("submitting");
    setError("");
    try {
      const res = await fetch("/api/thesis-registration-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Email is intentionally omitted here — the server always uses the
        // caller's verified session email, never a client-supplied value.
        body: JSON.stringify({ nim, name, thesisTitle, scheme, locale }),
      });
      if (res.status === 401) {
        // The session backing this page can lapse while the dialog sits
        // open (the visitor was reading/filling it for a while) — rather
        // than leaving them stuck on a dead-end "please log in" error with
        // no visible next step, send them to re-login now; Google bounces
        // them straight back to this same page afterward.
        window.location.href = `/api/auth/google/login?redirect_to=${encodeURIComponent("/dashboard-mahasiswa")}`;
        return;
      }
      if (res.status === 429) {
        throw new Error(t("Terlalu banyak percobaan. Coba lagi dalam beberapa saat."));
      }
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(t(data?.message || "Permintaan gagal dikirim."));
      }
      setStatus("success");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Permintaan gagal dikirim."));
      setStatus("idle");
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          // Reset so a re-open after a completed/failed submission starts fresh.
          setStatus("idle");
          setError("");
        }
      }}
    >
      <Dialog.Trigger asChild>
        <button type="button" className={cn(buttonVariants({ variant: "outline" }), "gap-2")}>
          {t("Ajukan sebagai Mahasiswa Bimbingan")}
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border bg-background p-6 shadow-xl duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:p-8">
          <Dialog.Title className="text-xl font-bold text-foreground">
            {t("Ajukan Pendaftaran Bimbingan")}
          </Dialog.Title>

          {status === "success" ? (
            <>
              <Dialog.Description className="text-sm leading-relaxed text-muted-foreground">
                {t(
                  "Permintaan pendaftaran kamu sudah dikirim. Kamu akan menerima email jika dosen pembimbing menyetujui atau menolak permintaan ini.",
                )}
              </Dialog.Description>
              <Dialog.Close asChild>
                <button type="button" className={cn(buttonVariants({}), "w-full")}>
                  {t("Tutup")}
                </button>
              </Dialog.Close>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="grid gap-4">
              <Dialog.Description className="text-sm leading-relaxed text-muted-foreground">
                {t("Isi data berikut untuk mengajukan pendaftaran sebagai mahasiswa bimbingan.")}
              </Dialog.Description>

              <div className="grid gap-1.5">
                <Label htmlFor="registration-email">{t("Email")}</Label>
                <Input id="registration-email" value={email} disabled readOnly />
                <p className="text-xs text-muted-foreground">
                  {t("Email diambil dari akun Google yang sedang login.")}
                </p>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="registration-nim">{t("NIM")}</Label>
                <Input
                  id="registration-nim"
                  value={nim}
                  onChange={(event) => setNim(event.target.value.replace(/\D/g, ""))}
                  inputMode="numeric"
                  required
                  maxLength={30}
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="registration-name">{t("Nama")}</Label>
                <Input
                  id="registration-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  maxLength={200}
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="registration-title">{t("Judul TA")}</Label>
                <Textarea
                  id="registration-title"
                  value={thesisTitle}
                  onChange={(event) => setThesisTitle(event.target.value)}
                  required
                  maxLength={300}
                  rows={3}
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="registration-scheme">{t("Skema Tugas Akhir")}</Label>
                <select
                  id="registration-scheme"
                  value={scheme}
                  onChange={(event) =>
                    setScheme(event.target.value as "Reguler" | "Capstone" | "Teknologi Tepat Guna")
                  }
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <option value="Reguler">{t("Reguler")}</option>
                  <option value="Capstone">{t("Capstone")}</option>
                  <option value="Teknologi Tepat Guna">{t("Teknologi Tepat Guna")}</option>
                </select>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "Mahasiswa Capstone dapat mengundang rekan satu tim (sesama Capstone) untuk bergabung pada jadwal bimbingan yang sama.",
                  )}
                </p>
              </div>

              <p className="rounded-lg border border-dashed border-primary/40 bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
                {t("Jika disetujui dosen pembimbing maka kamu dapat melakukan login.")}
              </p>

              {error && <p className="text-sm text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={status === "submitting"}
                className={cn(buttonVariants({}), "w-full")}
              >
                {status === "submitting" ? t("Mengirim…") : t("Kirim Permintaan")}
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
