"use client";

import { useLocale } from "@/i18n/client";
import { ArrowLeft, ExternalLink, Maximize2, Minimize2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * An interactive lab page (one of our own /labs routes) shown inside an
 * article. Supports both inline embedding (auto-sized via postMessage) and
 * an in-page fullscreen overlay with close / Escape / back-to-article controls.
 */
export function LabEmbed({ href }: { href: string }) {
  const locale = useLocale();
  const isId = locale === "id";

  const frame = useRef<HTMLIFrameElement>(null);
  const modalFrame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(1100);
  const [modalHeight, setModalHeight] = useState(1100);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; height?: number } | null;
      if (data?.type !== "lab-height" || typeof data.height !== "number") return;
      const clamped = Math.min(5000, Math.max(420, Math.ceil(data.height)));
      if (event.source === frame.current?.contentWindow) {
        setHeight(clamped);
      } else if (event.source === modalFrame.current?.contentWindow) {
        setModalHeight(clamped);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (!fullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [fullscreen]);

  return (
    <>
      <span className="my-8 block overflow-hidden rounded-lg border border-border">
        <span className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/50 px-4 py-3">
          <span className="text-sm text-foreground">
            <span className="font-semibold">
              {isId ? "Simulator interaktif." : "Interactive simulator."}
            </span>{" "}
            <span className="text-muted-foreground">
              {isId
                ? "Bisa dijalankan di sini, tapi lebih lega di layar penuh."
                : "Runs inline here, or expand to full screen for more room."}
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-90"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? "Buka layar penuh" : "Open full screen"}</span>
            </button>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              title={isId ? "Buka di tab baru" : "Open in new tab"}
              style={{ textDecoration: "none" }}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? "Tab baru" : "New tab"}</span>
            </a>
          </span>
        </span>
        <iframe
          ref={frame}
          src={`${href}?embed=1`}
          title={isId ? "Simulator interaktif" : "Interactive simulator"}
          loading="lazy"
          className="block w-full border-0 bg-background"
          style={{ height }}
        />
      </span>

      {fullscreen && (
        <span
          role="dialog"
          aria-modal="true"
          aria-label={isId ? "Simulator interaktif layar penuh" : "Full-screen interactive simulator"}
          className="fixed inset-0 z-70 flex flex-col bg-background/95 backdrop-blur-md"
        >
          <span className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 shadow-xs sm:px-6">
            <span className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground transition-colors hover:bg-accent hover:text-accent-foreground sm:text-sm"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{isId ? "Kembali ke artikel" : "Back to article"}</span>
              </button>
              <span className="hidden text-sm font-medium text-muted-foreground sm:inline">
                {isId ? "Mode Layar Penuh · Tekan Esc untuk menutup" : "Full-screen Mode · Press Esc to close"}
              </span>
            </span>

            <span className="flex items-center gap-2">
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: "none" }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:text-sm"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? "Tab baru" : "New tab"}</span>
              </a>
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                aria-label={isId ? "Tutup layar penuh" : "Close full screen"}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 sm:text-sm"
              >
                <Minimize2 className="h-3.5 w-3.5 sm:hidden" aria-hidden="true" />
                <X className="hidden h-4 w-4 sm:inline" aria-hidden="true" />
                <span>{isId ? "Tutup" : "Close"}</span>
              </button>
            </span>
          </span>

          <span className="min-h-0 flex-1 overflow-y-auto bg-background">
            <iframe
              ref={modalFrame}
              src={`${href}?embed=1`}
              title={isId ? "Simulator interaktif layar penuh" : "Full-screen interactive simulator"}
              className="mx-auto block min-h-full w-full max-w-[1440px] border-0 bg-background"
              style={{ height: modalHeight }}
            />
          </span>
        </span>
      )}
    </>
  );
}
