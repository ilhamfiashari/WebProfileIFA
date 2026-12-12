"use client";

import { useLocale, useT } from "@/i18n/client";
import { formatDate as formatLocaleDate } from "@/i18n/format";
import { Bell } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../_components/ui/dropdown-menu";

// Every kind here also emails this student (see thesis-notification-mailer.ts)
// — the bell just surfaces the same events so they don't require checking
// email to notice.
type NotificationItem = {
  id: string;
  kind:
    | "progress_reviewed"
    | "no_activity"
    | "fill_reminder"
    | "bimbingan_blocked"
    | "bimbingan_unblocked"
    | "session_reminder"
    | "booking_cancelled"
    | "registration_approved"
    | "plagiarism_reviewed"
    | "feedback_status_changed"
    | "document_reviewed"
    | "schedule_available"
    | "announcement"
    | "revision_decided"
    | "approval_letter_reviewed"
    | "suspicious_login";
  title: string;
  message: string | null;
  occurredAt: string;
  link: string;
};

const POLL_INTERVAL_MS = 60_000;
const SEEN_KEY = "student-notif-seen-reviews";

function loadSeenIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveSeenIds(ids: Set<string>) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(ids).slice(-200)));
  } catch {
    // Private-mode/blocked storage — the badge just won't remember "seen".
  }
}

export function NotificationBell() {
  const t = useT();
  const locale = useLocale();
  const formatDate = (value: string) =>
    formatLocaleDate(locale, value, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [seenIds, setSeenIds] = useState<Set<string>>(new Set());
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [alignOffset, setAlignOffset] = useState(0);

  useEffect(() => {
    setSeenIds(loadSeenIds());
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch("/api/thesis-progress/notifications", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (!cancelled) setItems(data?.items ?? []);
      } catch {
        // Silently skip — the bell just stays at its last known state.
      }
    };
    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const unseenCount = items.filter((item) => !seenIds.has(item.id)).length;

  const handleOpenChange = (open: boolean) => {
    // On phones other header buttons sit right of the bell, so a menu aligned
    // to it floats mid-screen — shift it to the screen's right edge instead.
    if (open) {
      const trigger = triggerRef.current;
      if (trigger && window.innerWidth < 768) {
        const gap = window.innerWidth - trigger.getBoundingClientRect().right - 16;
        setAlignOffset(-Math.max(gap, 0));
      } else {
        setAlignOffset(0);
      }
    }
    if (open && items.length > 0) {
      const next = new Set(seenIds);
      items.forEach((item) => next.add(item.id));
      setSeenIds(next);
      saveSeenIds(next);
    }
  };

  return (
    <DropdownMenu onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          ref={triggerRef}
          type="button"
          aria-label={t("Notifikasi ({unseen} baru)", { unseen: unseenCount })}
          className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-border text-foreground"
        >
          <Bell className="h-4 w-4" />
          {unseenCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-none text-white">
              {unseenCount > 99 ? "99+" : unseenCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        alignOffset={alignOffset}
        className="w-80 max-w-[calc(100vw-2rem)]"
      >
        <DropdownMenuLabel className="font-normal text-muted-foreground">
          {t("Notifikasi terbaru")}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <p className="px-2 py-3 text-center text-sm text-muted-foreground">
            {t("Belum ada notifikasi baru.")}
          </p>
        ) : (
          items.map((item) => (
            <DropdownMenuItem key={item.id} asChild>
              <Link href={item.link} className="flex flex-col items-start gap-0.5">
                <span className="text-sm font-medium">
                  {formatDate(item.occurredAt)} · {item.title}
                </span>
                {item.message && (
                  <span className="line-clamp-3 text-xs text-muted-foreground">{item.message}</span>
                )}
              </Link>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
