"use client";

import { useT } from "@/i18n/client";
import Link from "next/link";
import * as React from "react";

import { SocialLinks } from "../../_config/socials";
import { cn } from "../../_lib/utils";
import { buttonVariants } from "../ui/button";
import CustomTooltip from "../ui/custom-tooltip";
import { openCookieConsentPreferences } from "./cookie-consent-popup";

export function SiteFooter({
  className,
  showCookieSettings = false,
  privacyUrl = "/privacy",
  impressumUrl = "/impressum",
}: React.HTMLAttributes<HTMLElement> & {
  showCookieSettings?: boolean;
  privacyUrl?: string;
  impressumUrl?: string;
}) {
  const t = useT();
  return (
    <footer className={cn(className)}>
      <div className="container mt-10 flex flex-col items-center justify-center gap-4 py-10">
        <div className="flex items-center justify-center gap-8">
          {SocialLinks.map((item, ind) => (
            <CustomTooltip icon={item.icon} text={item.username} key={ind}>
              <Link
                href={item.link}
                target="_blank"
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-10 w-10 p-2")}
              >
                <item.icon className="h-5 w-5" />
              </Link>
            </CustomTooltip>
          ))}
        </div>
        {showCookieSettings && (
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-muted-foreground">
            <Link href={privacyUrl} className="transition-colors hover:text-foreground hover:underline">
              {t("Privacy")}
            </Link>
            <span aria-hidden="true">·</span>
            <Link
              href={impressumUrl}
              className="transition-colors hover:text-foreground hover:underline"
            >
              {t("Impressum")}
            </Link>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={openCookieConsentPreferences}
              className="transition-colors hover:text-foreground hover:underline"
            >
              {t("Cookie preferences")}
            </button>
          </div>
        )}
      </div>
    </footer>
  );
}
