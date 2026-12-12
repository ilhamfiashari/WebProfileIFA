"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonVariants } from "../_components/ui/button";
import { cn } from "../_lib/utils";
import { useT } from "@/i18n/client";

export function AcknowledgeButton({ next }: { next: string }) {
  const t = useT();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const handleClick = async () => {
    setSubmitting(true);
    try {
      // Best-effort: only a logged-in registered student actually has
      // anything to record. A visitor reading this page without a session
      // (or just re-reading it after already acknowledging) should still
      // be able to continue.
      await fetch("/api/announcement/ack", { method: "POST" });
    } catch {
      // ignore — continue regardless
    } finally {
      router.push(next);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={submitting}
      className={cn(buttonVariants({ size: "lg" }), "w-full gap-2 sm:w-auto")}
    >
      {submitting ? t("Memproses…") : t("Saya Paham dan Mengerti")}
    </button>
  );
}
