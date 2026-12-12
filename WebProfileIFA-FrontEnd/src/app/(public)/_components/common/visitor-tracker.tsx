"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { COOKIE_CONSENT_EVENT, readCookieConsent } from "./cookie-consent-popup";

const TRACKING_WINDOW_MS = 10_000;

function safeReferrer() {
  if (!document.referrer) return undefined;
  try {
    const referrer = new URL(document.referrer);
    return `${referrer.origin}${referrer.pathname}`;
  } catch {
    return undefined;
  }
}

export function VisitorTracker({ requireConsent = true }: { requireConsent?: boolean }) {
  const pathname = usePathname();
  const [consentVersion, setConsentVersion] = useState(0);

  useEffect(() => {
    const onConsentChange = () => setConsentVersion((v) => v + 1);
    window.addEventListener(COOKIE_CONSENT_EVENT, onConsentChange);
    return () => window.removeEventListener(COOKIE_CONSENT_EVENT, onConsentChange);
  }, []);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin-ifa") || pathname.startsWith("/api/")) return;

    if (requireConsent) {
      const consent = readCookieConsent();
      if (!consent?.analytics) return;
    }

    const storageKey = `visitor-track:${pathname}`;
    const lastTracked = Number(sessionStorage.getItem(storageKey) || 0);
    if (Date.now() - lastTracked < TRACKING_WINDOW_MS) return;
    sessionStorage.setItem(storageKey, String(Date.now()));

    const timeout = window.setTimeout(() => {
      void fetch("/api/visitors/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: pathname,
          referrer: safeReferrer(),
        }),
        keepalive: true,
      }).catch(() => undefined);
    }, 400);

    return () => window.clearTimeout(timeout);
  }, [pathname, requireConsent, consentVersion]);

  return null;
}
