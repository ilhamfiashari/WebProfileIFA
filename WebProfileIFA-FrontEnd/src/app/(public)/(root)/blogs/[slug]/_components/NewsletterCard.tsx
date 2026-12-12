"use client";

import Link from "next/link";
import { ArrowRight, Bookmark, CheckCircle2, Heart, Mail, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useLocale } from "@/i18n/client";

type NewsletterCardProps = {
  loggedIn: boolean;
  userEmail?: string;
  initialSubscribed: boolean;
  savedCount?: number;
  likedCount?: number;
};

export function NewsletterCard({
  loggedIn,
  userEmail,
  initialSubscribed,
  savedCount = 0,
  likedCount = 0,
}: NewsletterCardProps) {
  const locale = useLocale();
  const isId = locale === "id";
  const [email, setEmail] = useState(userEmail ?? "");
  const [honeypot, setHoneypot] = useState("");
  const [subscribed, setSubscribed] = useState(initialSubscribed);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const handleSubscribe = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;

    const trimmed = email.trim();
    if (!trimmed) {
      setFeedback({
        kind: "err",
        text: isId ? "Masukkan alamat email Anda terlebih dahulu." : "Please enter your email address.",
      });
      return;
    }

    setPending(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/posts/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, website: honeypot }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        subscribed?: boolean;
        message?: string;
      };
      if (!res.ok) {
        throw new Error(
          data.message ||
            (res.status === 429
              ? isId
                ? "Terlalu banyak percobaan. Coba lagi sebentar lagi."
                : "Too many attempts. Please try again shortly."
              : isId
                ? "Gagal mendaftarkan email."
                : "Could not subscribe your email."),
        );
      }
      setSubscribed(true);
      setFeedback({
        kind: "ok",
        text: isId
          ? "Terima kasih! Email Anda terdaftar untuk notifikasi artikel baru."
          : "Thanks! Your email is subscribed to new article alerts.",
      });
    } catch (error) {
      setFeedback({
        kind: "err",
        text:
          error instanceof Error
            ? error.message
            : isId
              ? "Terjadi kesalahan. Coba lagi nanti."
              : "Something went wrong. Please try again.",
      });
    } finally {
      setPending(false);
    }
  };

  const handleUnsubscribe = async () => {
    if (pending || !loggedIn) return;
    setPending(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/posts/newsletter/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error();
      setSubscribed(false);
      setFeedback({
        kind: "ok",
        text: isId
          ? "Langganan email telah dihentikan."
          : "Your email subscription has been cancelled.",
      });
    } catch {
      setFeedback({
        kind: "err",
        text: isId
          ? "Gagal menghentikan langganan. Coba lagi."
          : "Could not unsubscribe. Please try again.",
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <section
      aria-labelledby="sidebar-newsletter-heading"
      className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2
            id="sidebar-newsletter-heading"
            className="text-base font-bold leading-snug text-foreground"
          >
            {isId ? "Berlangganan Artikel via Email" : "Subscribe to Articles via Email"}
          </h2>
        </div>

        {/* Subtle envelope accent matching the visual design */}
        <svg
          viewBox="0 0 64 56"
          className="h-12 w-12 shrink-0 text-blue-500/20 dark:text-blue-400/20"
          fill="none"
          aria-hidden="true"
        >
          <rect x="8" y="18" width="48" height="32" rx="6" fill="currentColor" />
          <path
            d="M14 14h36v14L32 39 14 28V14Z"
            fill="currentColor"
            fillOpacity="0.45"
          />
          <rect x="20" y="10" width="24" height="3" rx="1.5" fill="currentColor" />
          <rect x="20" y="16" width="18" height="3" rx="1.5" fill="currentColor" />
        </svg>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
        {isId
          ? "Dapatkan artikel terbaru dan notifikasi publikasi langsung melalui email Anda."
          : "Get new articles and interactive lab notifications delivered directly to your inbox."}
      </p>

      {subscribed ? (
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isId ? "Anda sudah berlangganan notifikasi artikel." : "You're subscribed to article updates."}
            </span>
          </div>

          {loggedIn && (
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/blogs?filter=saved"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-muted/40 px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:border-blue-500/40 hover:bg-blue-500/5"
              >
                <Bookmark className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>
                  {isId ? "Disimpan" : "Saved"} ({savedCount})
                </span>
              </Link>
              <Link
                href="/blogs?filter=liked"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-muted/40 px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:border-blue-500/40 hover:bg-blue-500/5"
              >
                <Heart className="h-3.5 w-3.5 text-rose-500" />
                <span>
                  {isId ? "Disukai" : "Liked"} ({likedCount})
                </span>
              </Link>
            </div>
          )}

          {loggedIn && (
            <button
              type="button"
              onClick={handleUnsubscribe}
              disabled={pending}
              className="text-xs text-muted-foreground underline underline-offset-2 transition-colors hover:text-foreground disabled:opacity-50"
            >
              {isId ? "Berhenti berlangganan" : "Unsubscribe"}
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubscribe} className="mt-4 space-y-2.5" noValidate>
          {/* Honeypot field for bots */}
          <input
            type="text"
            name="website"
            value={honeypot}
            onChange={(event) => setHoneypot(event.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hidden"
          />
          <label className="relative block">
            <span className="sr-only">
              {isId ? "Alamat email" : "Email address"}
            </span>
            <Mail
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={isId ? "Masukkan email Anda" : "Enter your email"}
              className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm text-foreground outline-none transition focus:border-blue-600 focus:ring-3 focus:ring-blue-600/15"
            />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
          >
            <span>
              {pending
                ? isId
                  ? "Mendaftarkan..."
                  : "Subscribing..."
                : isId
                  ? "Berlangganan"
                  : "Subscribe"}
            </span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      )}

      {feedback && (
        <p
          role="status"
          className={`mt-2.5 text-xs ${
            feedback.kind === "ok"
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-destructive"
          }`}
        >
          {feedback.text}
        </p>
      )}

      <div className="mt-3.5 flex items-start gap-2 text-[11px] leading-snug text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/80" aria-hidden="true" />
        <span>
          {isId
            ? "Notifikasi artikel baru. Bisa berhenti berlangganan kapan saja."
            : "New article alerts only. Unsubscribe anytime."}
        </span>
      </div>
    </section>
  );
}
