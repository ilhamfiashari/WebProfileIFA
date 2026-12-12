"use client";

import { useRef, useState } from "react";
import { buttonVariants } from "../../_components/ui/button";
import { useT } from "@/i18n/client";

const MAX_SCREENSHOT_BYTES = 500 * 1024;
const REPORT_TYPES = ["Saran Fitur", "Bug"] as const;

export function LaporForm() {
  const t = useT();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<(typeof REPORT_TYPES)[number]>("Saran Fitur");
  const [message, setMessage] = useState("");
  const [selectedFileName, setSelectedFileName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!message.trim()) {
      setError(t("Isi pesan laporan terlebih dahulu."));
      return;
    }
    const file = fileInputRef.current?.files?.[0];
    if (file && file.size > MAX_SCREENSHOT_BYTES) {
      setError(t("Ukuran screenshot maksimal 500KB."));
      return;
    }
    setSubmitting(true);
    setError("");
    setSuccess(false);
    try {
      const formData = new FormData();
      formData.set("type", type);
      formData.set("message", message.trim());
      if (file) formData.set("screenshot", file);

      const response = await fetch("/api/feedback-reports", { method: "POST", body: formData });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(t(data?.message || "Laporan gagal dikirim."));
      }

      setMessage("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setSelectedFileName("");
      setSuccess(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("Laporan gagal dikirim."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-background p-5 shadow-sm"
    >
      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          {t("Jenis Laporan")}
        </label>
        <div className="flex gap-2">
          {REPORT_TYPES.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setType(option)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
                type === option
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              {t(option)}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          {type === "Bug" ? t("Ceritakan bug yang kamu temui") : t("Ceritakan saran fitur kamu")}
        </label>
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={5}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-muted-foreground">
          {t("Screenshot bug (opsional) — PNG/JPG/WEBP, maks 500KB")}
        </label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => setSelectedFileName(event.target.files?.[0]?.name ?? "")}
          className="block w-full text-sm text-foreground file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
        />
        {selectedFileName && (
          <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            {selectedFileName}
            <button
              type="button"
              onClick={() => {
                if (fileInputRef.current) fileInputRef.current.value = "";
                setSelectedFileName("");
              }}
              className="font-semibold text-red-600 hover:underline"
            >
              {t("Hapus")}
            </button>
          </p>
        )}
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
      {success && (
        <p className="text-xs font-semibold text-emerald-600">
          {t("Terima kasih! Laporan kamu sudah terkirim.")}
        </p>
      )}

      <div>
        <button type="submit" disabled={submitting} className={buttonVariants({ size: "sm" })}>
          {submitting ? t("Mengirim…") : t("Kirim Laporan")}
        </button>
      </div>
    </form>
  );
}
