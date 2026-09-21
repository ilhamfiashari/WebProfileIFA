"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../../../_components/ui/dropdown-menu";
import { Link2, Share2 } from "lucide-react";
import { useState } from "react";
import { FaBluesky, FaFacebook, FaLinkedin, FaThreads, FaXTwitter } from "react-icons/fa6";
import { useT } from "@/i18n/client";

export function ShareButton({ url, title }: { url: string; title: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  const shareLinks = [
    {
      label: t("Share on Bluesky"),
      icon: FaBluesky,
      href: `https://bsky.app/intent/compose?text=${encodeURIComponent(`${title} ${url}`)}`,
    },
    {
      label: t("Share on Facebook"),
      icon: FaFacebook,
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    },
    {
      label: t("Share on LinkedIn"),
      icon: FaLinkedin,
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    },
    {
      label: t("Share on Threads"),
      icon: FaThreads,
      href: `https://www.threads.net/intent/post?text=${encodeURIComponent(`${title} ${url}`)}`,
    },
    {
      label: t("Share on X"),
      icon: FaXTwitter,
      href: `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
    },
  ];

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable — nothing more we can do here.
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent"
        >
          <Share2 className="h-4 w-4" />
          {t("Share")}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuItem onSelect={copyLink} className="gap-2.5">
          <Link2 className="h-4 w-4" />
          {copied ? t("Tersalin!") : t("Copy link")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {shareLinks.map((item) => (
          <DropdownMenuItem key={item.label} asChild className="gap-2.5">
            <a href={item.href} target="_blank" rel="noopener noreferrer">
              <item.icon className="h-4 w-4" />
              {item.label}
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
