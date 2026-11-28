"use client";

import { useT } from "@/i18n/client";
import type { CookieConsentSettings } from "@/utils/api";
import { ArrowLeft, Check, Cookie, ShieldCheck, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "../../_lib/utils";

export const COOKIE_CONSENT_KEY = "ifa-cookie-consent";
export const COOKIE_CONSENT_EVENT = "ifa:cookie-consent-changed";
export const OPEN_COOKIE_CONSENT_EVENT = "ifa:open-cookie-consent";

export type CookieConsentState = {
  version: 1;
  essential: true;
  analytics: boolean;
  preferences: boolean;
  updatedAt: string;
};

export function readCookieConsent(): CookieConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (typeof parsed.analytics !== "boolean" || typeof parsed.preferences !== "boolean") {
      return null;
    }
    return {
      version: 1,
      essential: true,
      analytics: parsed.analytics,
      preferences: parsed.preferences,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function openCookieConsentPreferences() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(OPEN_COOKIE_CONSENT_EVENT));
  }
}

function writeCookieConsent(state: CookieConsentState) {
  try {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(state));
  } catch {
    // Storage may be blocked in strict private mode; still emit event for this tab.
  }
  try {
    const value = encodeURIComponent(
      JSON.stringify({ analytics: state.analytics, preferences: state.preferences }),
    );
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `ifa_cookie_consent=${value}; Path=/; Max-Age=15552000; SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie errors in restricted contexts.
  }
  window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_EVENT, { detail: state }));
}

export function CookieConsentPopup({ settings }: { settings: CookieConsentSettings }) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const [managing, setManaging] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [preferences, setPreferences] = useState(true);

  useEffect(() => {
    if (!settings.enabled) return;
    const existing = readCookieConsent();
    if (!existing) {
      setVisible(true);
    } else {
      setAnalytics(existing.analytics);
      setPreferences(existing.preferences);
    }

    const handleOpen = () => {
      const current = readCookieConsent();
      if (current) {
        setAnalytics(current.analytics);
        setPreferences(current.preferences);
      }
      setManaging(true);
      setVisible(true);
    };

    window.addEventListener(OPEN_COOKIE_CONSENT_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_COOKIE_CONSENT_EVENT, handleOpen);
  }, [settings.enabled]);

  if (!settings.enabled || !visible) return null;

  const commit = (nextAnalytics: boolean, nextPreferences: boolean) => {
    writeCookieConsent({
      version: 1,
      essential: true,
      analytics: nextAnalytics,
      preferences: nextPreferences,
      updatedAt: new Date().toISOString(),
    });
    setAnalytics(nextAnalytics);
    setPreferences(nextPreferences);
    setManaging(false);
    setVisible(false);
  };

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-consent-title"
      className={cn(
        "fixed bottom-4 left-4 z-50 w-[min(24.5rem,calc(100vw-2rem))] overflow-hidden",
        "rounded-2xl border border-border bg-card/95 text-card-foreground shadow-2xl backdrop-blur-md",
        "animate-in fade-in-0 slide-in-from-bottom-4 duration-300",
      )}
    >
      {!managing ? (
        <div className="p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Cookie className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2
              id="cookie-consent-title"
              className="font-heading text-lg font-bold tracking-tight text-card-foreground"
            >
              {t("This site uses cookies")}
            </h2>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {t(
              "I use privacy-friendly analytics to understand how visitors use the site. No advertising, no third-party tracking. You can accept, reject, or pick categories.",
            )}
          </p>

          <div className="mt-5 space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => commit(true, true)}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("Accept all")}
              </button>
              <button
                type="button"
                onClick={() => commit(false, false)}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("Reject all")}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setManaging(true)}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              {t("Manage preferences")}
            </button>
          </div>
        </div>
      ) : (
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setManaging(false)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {t("Back")}
            </button>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {t("Privacy settings")}
            </span>
          </div>

          <h2
            id="cookie-consent-title"
            className="mt-2 font-heading text-base font-bold tracking-tight text-card-foreground"
          >
            {t("Manage cookie preferences")}
          </h2>

          <div className="mt-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-card-foreground">{t("Essential cookies")}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  {t("Required for sign-in sessions, language, security, and core navigation.")}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                {t("Always on")}
              </span>
            </div>

            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-border bg-background/60 p-3 transition hover:border-primary/40">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-card-foreground">
                  {t("Privacy-friendly analytics")}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  {t("Helps measure article reads and page visits without third-party trackers.")}
                </p>
              </div>
              <input
                type="checkbox"
                checked={analytics}
                onChange={(e) => setAnalytics(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary"
              />
            </label>

            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-border bg-background/60 p-3 transition hover:border-primary/40">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-card-foreground">
                  {t("Site preferences")}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  {t("Remembers your chosen visual theme and accessibility adjustments.")}
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences}
                onChange={(e) => setPreferences(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary"
              />
            </label>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => commit(analytics, preferences)}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {t("Save preferences")}
            </button>
            <button
              type="button"
              onClick={() => commit(true, true)}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-secondary px-3 text-xs font-semibold text-secondary-foreground transition hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t("Accept all")}
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2.5 border-t border-border bg-muted/45 px-5 py-2.5 text-xs font-medium text-muted-foreground sm:px-6">
        <Link
          href={settings.privacyUrl || "/privacy"}
          onClick={() => setVisible(false)}
          className="transition-colors hover:text-foreground hover:underline"
        >
          {t("Privacy")}
        </Link>
        <span aria-hidden="true">·</span>
        <Link
          href={settings.impressumUrl || "/impressum"}
          onClick={() => setVisible(false)}
          className="transition-colors hover:text-foreground hover:underline"
        >
          {t("Impressum")}
        </Link>
      </div>
    </aside>
  );
}
