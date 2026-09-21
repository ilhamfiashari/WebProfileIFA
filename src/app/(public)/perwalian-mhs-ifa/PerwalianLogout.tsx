"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/i18n/client";

/** "Not you? Log out": a wrong account must never leave someone stuck here. */
export function PerwalianLogout() {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const logout = async () => {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.refresh();
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={logout}
      disabled={busy}
      className="text-sm font-semibold text-muted-foreground hover:text-foreground hover:underline disabled:opacity-60"
    >
      {t("Keluar")}
    </button>
  );
}
