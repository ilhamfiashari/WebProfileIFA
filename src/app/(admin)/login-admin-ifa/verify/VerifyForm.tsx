"use client";

import { useT } from "@/i18n/client";
import { useState } from "react";
import { AdminMfaChallenge } from "../../_components/AdminMfaChallenge";

export function VerifyForm({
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
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      window.location.assign("/login-admin-ifa");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <AdminMfaChallenge
        method={method}
        maskedEmail={maskedEmail}
        // A full navigation, not router.push: the next request must carry the
        // freshly promoted admin session cookie.
        onVerified={() => window.location.assign(destination)}
      />
      <button
        type="button"
        onClick={cancel}
        disabled={leaving}
        className="text-sm text-gray-500 hover:text-gray-700 hover:underline dark:text-gray-400"
      >
        {leaving ? t("Cancelling…") : t("Cancel and sign out")}
      </button>
    </div>
  );
}
