"use client";

import { useLocale } from "@/i18n/client";
import { ArrowLeft, BookOpen, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Floating/sticky navigation bar shown only when a /labs/* page is opened
 * standalone (not inside an article's ?embed=1 iframe), letting the visitor
 * cleanly close the tab or return to the article they came from.
 */
export function LabStandaloneBar() {
  const locale = useLocale();
  const isId = locale === "id";
  const router = useRouter();
  const searchParams = useSearchParams();
  const isEmbed = searchParams.get("embed") === "1";

  const [isTopWindow, setIsTopWindow] = useState(false);
  const [hasOpener, setHasOpener] = useState(false);
  const [referrerArticle, setReferrerArticle] = useState<string | null>(null);

  useEffect(() => {
    try {
      setIsTopWindow(window.self === window.top);
      setHasOpener(Boolean(window.opener));
      if (document.referrer) {
        const ref = new URL(document.referrer);
        if (ref.origin === window.location.origin && ref.pathname.startsWith("/blogs")) {
          setReferrerArticle(`${ref.pathname}${ref.search}`);
        }
      }
    } catch {
      setIsTopWindow(false);
    }
  }, []);

  if (isEmbed || !isTopWindow) return null;

  const handleBack = () => {
    if (referrerArticle) {
      router.push(referrerArticle);
      return;
    }
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/blogs");
  };

  const handleClose = () => {
    if (hasOpener) {
      window.close();
      return;
    }
    handleBack();
  };

  return (
    <div className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground transition-colors hover:bg-accent hover:text-accent-foreground sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{isId ? "Kembali ke artikel" : "Back to article"}</span>
          </button>
          <Link
            href="/blogs"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:text-sm"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? "Semua artikel" : "All articles"}</span>
          </Link>
        </div>

        <button
          type="button"
          onClick={handleClose}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 sm:text-sm"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span>{hasOpener ? (isId ? "Tutup lab" : "Close lab") : isId ? "Tutup" : "Close"}</span>
        </button>
      </div>
    </div>
  );
}
