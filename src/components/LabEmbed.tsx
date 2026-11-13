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
      <iframe
        ref={frame}
        src={`${href}?embed=1`}
        title="Simulator interaktif"
        loading="lazy"
        className="block w-full border-0 bg-background"
        style={{ height }}
      />
      <span className="flex items-center justify-between gap-3 border-t border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
        <span>Simulator interaktif, bisa dijalankan langsung di sini.</span>
        <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-2">
          Buka layar penuh
        </a>
      </span>
    </span>
  );
}
