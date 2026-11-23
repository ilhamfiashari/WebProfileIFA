"use client";

import { useEffect, useRef, useState } from "react";

export type SimEntry = {
  id: string;
  label: string;
};

export function ExactSimulationFrame({
  embed,
  title,
  simulations,
}: {
  embed?: boolean;
  title: string;
  simulations: SimEntry[];
}) {
  const [activeId, setActiveId] = useState(simulations[0]?.id ?? "");
  const [frameHeight, setFrameHeight] = useState(920);
  const rootRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as { type?: string; height?: number } | null;
      if (data?.type === "sim-height" && typeof data.height === "number" && Number.isFinite(data.height)) {
        setFrameHeight(Math.max(400, Math.ceil(data.height)));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (!embed || !rootRef.current || window.parent === window) return;
    const element = rootRef.current;
    const report = () => {
      window.parent.postMessage(
        { type: "lab-height", height: Math.ceil(element.getBoundingClientRect().height) },
        window.location.origin,
      );
    };
    const observer = new ResizeObserver(report);
    observer.observe(element);
    report();
    return () => observer.disconnect();
  }, [embed, frameHeight, activeId]);

  const activeSim = simulations.find((s) => s.id === activeId) ?? simulations[0];

  return (
    <div ref={rootRef} className={embed ? "w-full" : "mx-auto max-w-[1380px] p-3 md:p-5"}>
      {simulations.length > 1 && (
        <div
          className="mb-3 flex flex-wrap gap-1.5 border-b border-border bg-background/90 px-3 py-2.5"
          role="tablist"
          aria-label={title}
        >
          {simulations.map((sim) => {
            const active = sim.id === activeSim.id;
            return (
              <button
                key={sim.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFrameHeight(920);
                  setActiveId(sim.id);
                }}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? "border-sky-600 bg-sky-600 text-white"
                    : "border-border bg-background text-foreground hover:bg-muted"
                }`}
              >
                {sim.label}
              </button>
            );
          })}
        </div>
      )}

      <iframe
        ref={iframeRef}
        key={activeSim.id}
        src={`/api/lab-sim/${activeSim.id}`}
        title={activeSim.label || title}
        sandbox="allow-scripts"
        style={{ height: `${frameHeight}px` }}
        className="block w-full border-0 bg-white"
      />
    </div>
  );
}
