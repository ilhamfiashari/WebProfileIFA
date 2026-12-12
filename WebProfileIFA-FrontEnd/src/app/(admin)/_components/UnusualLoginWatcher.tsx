"use client";

import { UnusualLoginModal, type SuspiciousLogin } from "@/components/security/UnusualLoginModal";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { adminFetch } from "../_lib/admin-fetch";

const STORAGE_KEY = "admin-unusual-login-seen";

/**
 * Checks once per admin session for a login that looked like a new device or
 * new location (see AdminActivityService.listRecentSuspicious) and prompts
 * for confirmation. A dismissed/handled login's id is remembered in
 * localStorage so the prompt doesn't reappear on every page load.
 */
export function UnusualLoginWatcher() {
  const router = useRouter();
  const [login, setLogin] = useState<SuspiciousLogin | null>(null);
  const [open, setOpen] = useState(false);
  const [securing, setSecuring] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminFetch<SuspiciousLogin[]>("/api/admin/security/suspicious-logins")
      .then((logins) => {
        if (cancelled || !Array.isArray(logins) || logins.length === 0) return;
        const latest = logins[0];
        let seen: string | null = null;
        try {
          seen = window.localStorage.getItem(STORAGE_KEY);
        } catch {
          // Private browsing or blocked storage: fall through and show it.
        }
        if (seen === latest.id) return;
        setLogin(latest);
        setOpen(true);
      })
      .catch(() => {
        // Best-effort: a failed check must never block the admin panel.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!login) return null;

  const markSeen = (id: string) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // Ignored — worst case the prompt reappears next load.
    }
  };

  return (
    <UnusualLoginModal
      open={open}
      onOpenChange={(next) => {
        if (!next) markSeen(login.id);
        setOpen(next);
      }}
      login={login}
      securing={securing}
      onConfirm={() => {
        markSeen(login.id);
        setOpen(false);
      }}
      onSecure={async () => {
        setSecuring(true);
        markSeen(login.id);
        try {
          await adminFetch("/api/admin/security/sessions/revoke-others", { method: "POST" });
        } catch {
          // Even if the revoke call fails, still get them to the security page.
        } finally {
          setOpen(false);
          router.push("/admin-ifa/settings");
        }
      }}
    />
  );
}
