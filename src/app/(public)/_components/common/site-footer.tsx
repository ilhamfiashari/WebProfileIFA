"use client";

import { useT } from "@/i18n/client";
import type { SocialLinkEntry, SocialPlatform } from "@/utils/api";
import Link from "next/link";
import * as React from "react";

import { SocialLinks } from "../../_config/socials";
import { cn } from "../../_lib/utils";
import { buttonVariants } from "../ui/button";
import CustomTooltip from "../ui/custom-tooltip";
import { openCookieConsentPreferences } from "./cookie-consent-popup";
import { Icons } from "./icons";

const PLATFORM_ICON: Record<SocialPlatform, React.ComponentType<{ className?: string }>> = {
  github: Icons.gitHub,
  threads: Icons.threads,
  linkedin: Icons.linkedin,
  instagram: Icons.instagram,
  email: Icons.gmail,
  x: Icons.x,
  youtube: Icons.youtube,
  scholar: Icons.scholar,
  sinta: Icons.sinta,
  orcid: Icons.orcid,
  tiktok: Icons.tiktok,
  website: Icons.website,
};

export function SiteFooter({
  className,
  showCookieSettings = false,
  privacyUrl = "/privacy",
  impressumUrl = "/impressum",
  socialLinks,
}: React.HTMLAttributes<HTMLElement> & {
  showCookieSettings?: boolean;
  privacyUrl?: string;
  impressumUrl?: string;
  socialLinks?: SocialLinkEntry[];
}) {
  const t = useT();
  const renderedLinks = socialLinks
    ? socialLinks
        .filter((item) => item.enabled && item.url)
        .map((item) => ({
          name: item.label,
          username: item.username || item.label,
          icon: PLATFORM_ICON[item.platform] ?? Icons.website,
          link: item.url,
        }))
    : SocialLinks;

  return (
    <footer className={cn(className)}>
      <div className="container mt-10 flex flex-col items-center justify-center gap-4 py-10">
        {renderedLinks.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-8">
            {renderedLinks.map((item, ind) => (
              <CustomTooltip icon={item.icon} text={item.username} key={`${item.name}-${ind}`}>
                <Link
                  href={item.link}
                  target={item.link.startsWith("mailto:") ? undefined : "_blank"}
                  rel={item.link.startsWith("mailto:") ? undefined : "noopener noreferrer"}
                  aria-label={item.name}
                  className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-10 w-10 p-2")}
                >
                  <item.icon className="h-5 w-5" />
                </Link>
              </CustomTooltip>
            ))}
          </div>
        )}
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
