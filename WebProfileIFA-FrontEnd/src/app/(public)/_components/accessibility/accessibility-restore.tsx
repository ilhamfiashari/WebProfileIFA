"use client";

import { Accessibility } from "lucide-react";
import { useEffect, useState } from "react";

import { useT } from "@/i18n/client";
import { VISIBILITY_EVENT, isButtonHidden, setButtonHidden } from "./menu-visibility";

/** Footer link that appears only after the floating button was hidden. */
export function AccessibilityRestore() {
  const t = useT();
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const sync = () => setHidden(isButtonHidden());
    sync();
    window.addEventListener(VISIBILITY_EVENT, sync);
    return () => window.removeEventListener(VISIBILITY_EVENT, sync);
  }, []);

  if (!hidden) return null;
  return (
    <div className="a11y-root flex justify-center pb-8 print:hidden">
      <button
        type="button"
        onClick={() => setButtonHidden(false)}
        className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Accessibility className="h-4 w-4" aria-hidden="true" />
        {t("Show accessibility menu")}
      </button>
    </div>
  );
}
