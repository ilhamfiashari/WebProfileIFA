"use client";

import { useState } from "react";
import { MfaChallenge } from "../_components/common/mfa-challenge";
import { useT } from "@/i18n/client";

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
    <div className="grid gap-6">
      <MfaChallenge
        method={method}
        maskedEmail={maskedEmail}
        // A full navigation, not router.push: the very next request must carry
        // the freshly issued (no longer pending) session cookie.
        onVerified={() => window.location.assign(destination)}
      />
      <button
        type="button"
        onClick={cancel}
        disabled={leaving}
        className="text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        {leaving ? t("Membatalkan…") : t("Batal dan keluar")}
      </button>
    </div>
  );
}
