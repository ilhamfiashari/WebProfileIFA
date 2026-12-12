"use client";

import { type MouseEvent, useState } from "react";

import { MATERIAL_CHECK_HEADER, type MaterialCheckResult } from "@/lib/material-check";
import { cn } from "../../_lib/utils";
import { Icons } from "./icons";
import { announceMaterialUnavailable } from "./material-unavailable-event";

const CHECK_TIMEOUT_MS = 15_000;

/**
 * "Buka Materi" button for a material file route. A plain left click asks the
 * route first (with the x-material-check header) whether the file can be
 * served; if not, the page shows MaterialUnavailableDialog instead of a new
 * tab with a bare error. The tab is opened before the check, while the click
 * still counts as a user gesture — opened after an await, popup blockers
 * would stop it.
 *
 * It stays a real link, so middle click, "open in new tab" and no-JS still
 * work; those land on the route's redirect back to the page with the dialog,
 * which is why it's rel="noopener" and not "noreferrer": the redirect needs
 * the Referer to find its way back.
 */
export function MaterialFileLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [checking, setChecking] = useState(false);

  const handleClick = async (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    if (checking) return;

    const url = new URL(href, window.location.href).toString();
    const tab = window.open("", "_blank");
    if (!tab) {
      // Blocked anyway: open it here; a failure redirects back with the dialog.
      window.location.assign(url);
      return;
    }
    tab.opener = null;

    setChecking(true);
    try {
      const response = await fetch(url, {
        headers: { [MATERIAL_CHECK_HEADER]: "1", Accept: "application/json" },
        cache: "no-store",
        // A signed-out visitor gets the login redirect: let the tab follow it.
        redirect: "manual",
        signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
      });
      const result =
        response.type === "opaqueredirect"
          ? null
          : ((await response.json().catch(() => null)) as MaterialCheckResult | null);

      if (result && !result.ok) {
        tab.close();
        announceMaterialUnavailable(result.reason);
      } else if (result?.download) {
        // An attachment never replaces the page, so fetch it from here: sent
        // to the new tab it would leave that tab empty once the download starts.
        tab.close();
        window.location.assign(url);
      } else {
        // OK, or an answer the check doesn't understand — the route itself
        // still handles whatever happens next.
        tab.location.href = url;
      }
    } catch {
      tab.close();
      announceMaterialUnavailable("unavailable");
    } finally {
      setChecking(false);
    }
  };

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      onClick={handleClick}
      aria-busy={checking || undefined}
      aria-disabled={checking || undefined}
      className={cn(className, checking && "cursor-progress opacity-80")}
    >
      {checking ? (
        <Icons.spinner className="h-4 w-4 animate-spin motion-reduce:animate-none" />
      ) : (
        <Icons.externalLink className="h-4 w-4" />
      )}
      {children}
    </a>
  );
}
