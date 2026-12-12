"use client";

import { UnusualLoginModal, type SuspiciousLogin } from "@/components/security/UnusualLoginModal";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { accountFetch } from "../../_lib/account-fetch";

const STORAGE_KEY = "student-unusual-login-seen";

/**
 * Student-side twin of the admin panel's UnusualLoginWatcher: checks once per
 * session for a login that looked like a new device or new location (see
 * UserActivityService.listRecentSuspicious) and prompts for confirmation.
 */
export function UnusualLoginWatcher() {
  const router = useRouter();
  const [login, setLogin] = useState<SuspiciousLogin | null>(null);
  const [open, setOpen] = useState(false);
  const [securing, setSecuring] = useState(false);

  useEffect(() => {
    let cancelled = false;
    accountFetch<SuspiciousLogin[]>("/api/user-account/activity/suspicious")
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
        // Best-effort: a failed check must never block the dashboard.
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
          await accountFetch("/api/user-account/sessions/revoke-others", { method: "POST" });
        } catch {
          // Even if the revoke call fails, still get them to the security page.
        } finally {
          setOpen(false);
          router.push("/dashboard-mahasiswa/pengaturan/riwayat-keamanan");
        }
      }}
    />
  );
}
