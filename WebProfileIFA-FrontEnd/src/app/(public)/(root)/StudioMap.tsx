"use client";

import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { StudioCopy } from "@/i18n/dictionary/studio";
import { MAP_HOME, MAP_NODES, MAP_REGION, type MapNode } from "./map-geometry";
import { MapController, mapRouteInfo } from "./map-network";
import type { FrameClock } from "./render-clock";
import styles from "./StudioMap.module.css";
import { StudioPopover, StudioTip } from "./StudioPopover";

const pct = (value: number, total: number) => `${((value / total) * 100).toFixed(3)}%`;
const ORDER = [...MAP_NODES].filter((node) => node.id !== "jakarta").sort((a, b) => a.x - b.x);

/**
 * The wall map's live layer: LEDs over the printed nodes, packets along the
 * printed trails, and a simulated route card for each city.
 */
export function StudioMap({
  clock,
  plates,
  plate,
  motion,
  locale,
  copy,
}: {
  clock: FrameClock;
  plates: RefObject<HTMLElement | null>;
  plate: string;
  motion: boolean;
  locale: "id" | "en";
  copy: StudioCopy["net"];
}) {
  const svg = useRef<SVGSVGElement>(null);
  const fill = useRef<HTMLCanvasElement>(null);
  const controller = useRef<MapController | null>(null);
  const prefix = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [hover, setHover] = useState<MapNode | null>(null);
  const [open, setOpen] = useState<MapNode | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const name = (node: MapNode) => (locale === "id" ? node.id_ : node.en);

  useEffect(() => {
    if (!svg.current || !fill.current || !plates.current) return;
    const made = new MapController({
      svg: svg.current,
      fill: fill.current,
      plates: plates.current,
      clock,
      idPrefix: `map${prefix}`,
      debug: new URLSearchParams(window.location.search).has("mapDebug"),
    });
    controller.current = made;
    return () => {
      made.dispose();
      controller.current = null;
    };
  }, [clock, plates, prefix]);
  useEffect(() => controller.current?.setPlate(plate), [plate]);
  useEffect(() => controller.current?.setMotion(motion), [motion]);
  useEffect(() => controller.current?.pinRoute(open?.id ?? null), [open]);

  const toPlate = (event: ReactPointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return [
      MAP_REGION.x + ((event.clientX - rect.left) / rect.width) * MAP_REGION.width,
      MAP_REGION.y + ((event.clientY - rect.top) / rect.height) * MAP_REGION.height,
    ] as const;
  };

  const info = useMemo(() => {
    if (!open) return null;
    const route = mapRouteInfo(open.id);
    const number = new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", {
      maximumFractionDigits: 1,
    });
    const label = (id: string) => {
      const node = MAP_NODES.find((item) => item.id === id);
      return node ? (locale === "id" ? node.id_ : node.en) : id;
    };
    const names = route.hops.map(label);
    const home = open.id === MAP_HOME;
    return {
      detail: home ? copy.homeDetail : `${copy.route}: ${names.join(" → ")}`,
      rows: home
        ? [
            { label: copy.route, value: `${label("jakarta")} → ${label("singapore")}` },
            { label: copy.latency, value: `${number.format(route.rtt)} ms` },
          ]
        : [
            { label: copy.latency, value: `≈ ${number.format(Math.round(route.rtt))} ms` },
            { label: copy.distance, value: `${number.format(route.km)} km` },
            { label: copy.hops, value: number.format(route.legs.length) },
          ],
    };
  }, [open, locale, copy]);

  const onKey = (event: ReactKeyboardEvent) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = (focusIndex + (event.key === "ArrowRight" ? 1 : -1) + ORDER.length) % ORDER.length;
    setFocusIndex(next);
    buttons.current[next]?.focus();
  };

  return (
    <>
      <canvas ref={fill} className={styles.fill} aria-hidden="true" />
      <svg ref={svg} className={styles.map} data-map-renderer aria-hidden="true" />
      <div
        className={styles.hit}
        role="group"
        aria-label={`${copy.map} · ${copy.mapHint}`}
        data-map-hit
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse") return;
          const [x, y] = toPlate(event);
          const node = controller.current?.nodeAt(x, y) ?? null;
          setHover((current) => (current?.id === node?.id ? current : node));
        }}
        onPointerLeave={() => setHover(null)}
        onClick={(event) => {
          const [x, y] = toPlate(event as unknown as ReactPointerEvent<HTMLElement>);
          const node = controller.current?.nodeAt(x, y, 12) ?? null;
          setOpen((current) => (node && current?.id !== node.id ? node : null));
        }}
        onKeyDown={onKey}
        data-cursor={hover ? "pointer" : "default"}
      >
        {ORDER.map((node, index) => (
          <button
            key={node.id}
            ref={(item) => {
              buttons.current[index] = item;
            }}
            type="button"
            className={styles.node}
            tabIndex={index === focusIndex ? 0 : -1}
            aria-label={name(node)}
            aria-expanded={open?.id === node.id}
            data-map-node={node.id}
            style={{
              left: pct(node.x - MAP_REGION.x, MAP_REGION.width),
              top: pct(node.y - MAP_REGION.y, MAP_REGION.height),
            }}
            onFocus={() => setFocusIndex(index)}
            onClick={(event) => {
              event.stopPropagation();
              setOpen((current) => (current?.id === node.id ? null : node));
            }}
          />
        ))}
      </div>
      {hover && !open && (
        <StudioTip
          x={hover.x}
          y={hover.y}
          text={hover.id === MAP_HOME ? `${name(hover)} · ${copy.home}` : name(hover)}
        />
      )}
      {open && info && (
        <StudioPopover
          // Beside the map, never over it, so the highlighted route stays visible.
          x={open.x > 745 ? MAP_REGION.x + 6 : MAP_REGION.x + MAP_REGION.width - 6}
          y={Math.min(290, Math.max(150, open.y))}
          side={open.x > 745 ? "left" : "right"}
          title={name(open)}
          detail={info.detail}
          rows={info.rows}
          badge={copy.simulated}
          note={copy.note}
          closeLabel={copy.close}
          tone={open.tone === "blue" ? "#6cc2ff" : "#ffb35a"}
          onClose={() => {
            const index = ORDER.findIndex((node) => node.id === open.id);
            setOpen(null);
            buttons.current[index]?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
}
