"use client";

import Link from "next/link";
import { CheckCircle2, MailX } from "lucide-react";
import { useState } from "react";
import { useLocale } from "@/i18n/client";

export function UnsubscribeClient({ token }: { token: string }) {
  const locale = useLocale();
  const isId = locale === "id";
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (pending || !token) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/posts/newsletter/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) throw new Error();
      setDone(true);
    } catch {
      setError(
        isId
          ? "Gagal memproses permintaan. Coba beberapa saat lagi."
          : "Could not process your request. Please try again shortly.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-xs">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600">
          {done ? <CheckCircle2 className="h-6 w-6 text-emerald-600" /> : <MailX className="h-6 w-6" />}
        </div>

        {done ? (
          <>
            <h1 className="text-xl font-bold text-foreground">
              {isId ? "Langganan Dihentikan" : "Unsubscribed"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {isId
                ? "Email Anda tidak akan lagi menerima notifikasi publikasi artikel baru."
                : "Your email will no longer receive new article notifications."}
            </p>
            <Link
              href="/blogs"
              className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {isId ? "Kembali ke Blog" : "Back to Blogs"}
            </Link>
          </>
        ) : !token ? (
          <>
            <h1 className="text-xl font-bold text-foreground">
              {isId ? "Tautan Tidak Valid" : "Invalid Link"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {isId
                ? "Tautan berhenti berlangganan tidak lengkap."
                : "This unsubscribe link is missing its token."}
            </p>
            <Link
              href="/blogs"
              className="mt-6 inline-flex h-10 items-center justify-center rounded-xl border border-border px-5 text-sm font-semibold text-foreground hover:bg-muted"
            >
              {isId ? "Kembali ke Blog" : "Back to Blogs"}
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold text-foreground">
              {isId ? "Berhenti Berlangganan?" : "Unsubscribe from Blog?"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {isId
                ? "Klik tombol di bawah untuk menghentikan notifikasi artikel baru melalui email."
                : "Click the button below to stop receiving new article notifications by email."}
            </p>
            {error && <p className="mt-3 text-xs text-destructive">{error}</p>}
            <button
              type="button"
              onClick={confirm}
              disabled={pending}
              className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {pending
                ? isId
                  ? "Memproses..."
                  : "Processing..."
                : isId
                  ? "Konfirmasi Berhenti Berlangganan"
                  : "Confirm Unsubscribe"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
