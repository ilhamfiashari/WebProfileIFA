"use client";

import styles from "@/components/portal-entry/PortalEntry.module.css";
import { useT } from "@/i18n/client";
import { LogOut } from "lucide-react";
import { useState } from "react";
import { MfaChallenge } from "../_components/common/mfa-challenge";

export function VerifyLoginPanel({
  method,
  maskedEmail,
  destination,
}: {
  method: "email_otp" | "passkey" | "totp";
  maskedEmail: string;
  destination: string;
}) {
  const t = useT();
  const [leaving, setLeaving] = useState(false);

  const cancel = async () => {
    setLeaving(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl border border-gray-200/90 bg-white/80 p-5 shadow-xs dark:border-gray-700/80 dark:bg-gray-900/40">
        <MfaChallenge
          method={method}
          maskedEmail={maskedEmail}
          // A full navigation, not router.push: the very next request must carry
          // the freshly issued (no longer pending) session cookie.
          onVerified={() => window.location.assign(destination)}
        />
      </div>
      <div className={styles.divider}>{t("atau")}</div>
      <button
        type="button"
        onClick={cancel}
        disabled={leaving}
        className={`${styles.action} ${styles.secondary}`}
      >
        <LogOut aria-hidden="true" />
        <span>{leaving ? t("Membatalkan…") : t("Batal dan keluar")}</span>
        <span />
      </button>
    </div>
  );
}
