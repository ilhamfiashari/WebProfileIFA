"use client";

import { Bookmark } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLocale } from "@/i18n/client";

type BookmarkButtonProps = {
  slug: string;
  initialBookmarked: boolean;
  initialCount?: number;
  loggedIn: boolean;
  variant?: "pill" | "compact" | "icon";
  showCount?: boolean;
  onChange?: (bookmarked: boolean, count: number) => void;
};

export function BookmarkButton({
  slug,
  initialBookmarked,
  initialCount = 0,
  loggedIn,
  variant = "pill",
  showCount = true,
  onChange,
}: BookmarkButtonProps) {
  const locale = useLocale();
  const pathname = usePathname();
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setBookmarked(initialBookmarked);
  }, [initialBookmarked]);

  useEffect(() => {
    setCount(initialCount);
  }, [initialCount]);

  useEffect(() => {
    const onSync = (event: Event) => {
      const detail = (
        event as CustomEvent<{ slug: string; bookmarked: boolean; count: number }>
      ).detail;
      if (detail?.slug !== slug) return;
      setBookmarked(detail.bookmarked);
      setCount(detail.count);
    };
    window.addEventListener("blog-bookmark-changed", onSync);
    return () => window.removeEventListener("blog-bookmark-changed", onSync);
  }, [slug]);

  const label =
    locale === "id"
      ? bookmarked
        ? "Tersimpan"
        : "Simpan"
      : bookmarked
        ? "Saved"
        : "Save";
  const loginTitle =
    locale === "id"
      ? "Masuk dengan Google untuk menyimpan artikel"
      : "Sign in with Google to save articles";

  const stopEvent = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };

  if (!loggedIn) {
    const loginHref = `/api/auth/google/login?redirect_to=${encodeURIComponent(pathname || "/blogs")}`;
    if (variant === "icon") {
      return (
        <a
          href={loginHref}
          onClick={(event) => event.stopPropagation()}
          title={loginTitle}
          aria-label={loginTitle}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/80 bg-background/90 text-muted-foreground shadow-xs backdrop-blur-xs transition-colors hover:border-blue-500/40 hover:text-blue-600"
        >
          <Bookmark className="h-4 w-4" />
        </a>
      );
    }

    return (
      <a
        href={loginHref}
        onClick={(event) => event.stopPropagation()}
        title={loginTitle}
        className={`inline-flex items-center gap-1.5 rounded-full border border-border font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground ${
          variant === "compact" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm"
        }`}
      >
        <Bookmark className={variant === "compact" ? "h-3.5 w-3.5" : "h-4 w-4"} />
        <span>{label}</span>
        {showCount && count > 0 && <span className="tabular-nums">({count})</span>}
      </a>
    );
  }

  const toggle = async (event: React.MouseEvent<HTMLButtonElement>) => {
    stopEvent(event);
    if (pending) return;

    const prevBookmarked = bookmarked;
    const prevCount = count;
    const nextBookmarked = !prevBookmarked;
    const nextCount = Math.max(0, prevBookmarked ? prevCount - 1 : prevCount + 1);

    setBookmarked(nextBookmarked);
    setCount(nextCount);
    setPending(true);
    try {
      const res = await fetch(`/api/posts/${encodeURIComponent(slug)}/bookmark`, {
        method: "POST",
      });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { bookmarked: boolean; bookmarkCount: number };
      setBookmarked(data.bookmarked);
      setCount(data.bookmarkCount);
      window.dispatchEvent(
        new CustomEvent("blog-bookmark-changed", {
          detail: { slug, bookmarked: data.bookmarked, count: data.bookmarkCount },
        }),
      );
      onChange?.(data.bookmarked, data.bookmarkCount);
    } catch {
      setBookmarked(prevBookmarked);
      setCount(prevCount);
    } finally {
      setPending(false);
    }
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={bookmarked}
        aria-label={label}
        title={label}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-full border shadow-xs backdrop-blur-xs transition-colors disabled:opacity-60 ${
          bookmarked
            ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-700"
            : "border-border/80 bg-background/90 text-muted-foreground hover:border-blue-500/40 hover:text-blue-600"
        }`}
      >
        <Bookmark className={`h-4 w-4 ${bookmarked ? "fill-current" : ""}`} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={bookmarked}
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium transition-colors disabled:opacity-60 ${
        variant === "compact" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm"
      } ${
        bookmarked
          ? "border-blue-600/40 bg-blue-600/10 text-blue-600 dark:border-blue-400/40 dark:text-blue-400"
          : "border-border text-muted-foreground hover:bg-accent hover:text-foreground"
      }`}
    >
      <Bookmark
        className={`${variant === "compact" ? "h-3.5 w-3.5" : "h-4 w-4"} ${
          bookmarked ? "fill-current" : ""
        }`}
      />
      <span>{label}</span>
      {showCount && count > 0 && <span className="tabular-nums">({count})</span>}
    </button>
  );
}
