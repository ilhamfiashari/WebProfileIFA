"use client";

import { useEffect, useRef, useState } from "react";

/**
 * An interactive lab page (one of our own /labs routes) shown inside an
 * article. The lab reports its own height, so the frame never shows an inner
 * scrollbar whether it is stacked on a phone or spread out on a desktop.
 */
export function LabEmbed({ href }: { href: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(1100);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== frame.current?.contentWindow) return;
      const data = event.data as { type?: string; height?: number } | null;
      if (data?.type === "lab-height" && typeof data.height === "number") {
        setHeight(Math.min(5000, Math.max(420, Math.ceil(data.height))));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <span className="my-8 block overflow-hidden rounded-lg border border-border">
      <span className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/50 px-4 py-3">
        <span className="text-sm text-foreground">
          <span className="font-semibold">Simulator interaktif.</span>{" "}
          <span className="text-muted-foreground">Bisa dijalankan di sini, tapi lebih lega di layar penuh.</span>
        </span>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          // The article's own link styling would otherwise turn the label the same colour as the button.
          style={{ color: "hsl(var(--background))", textDecoration: "none" }}
          className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-90"
        >
          Buka layar penuh
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M9 2h5v5M14 2 7.5 8.5M12 9.5V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </span>
      <iframe
        ref={frame}
        src={`${href}?embed=1`}
        title="Simulator interaktif"
        loading="lazy"
        className="block w-full border-0 bg-background"
        style={{ height }}
      />
    </span>
  );
}
