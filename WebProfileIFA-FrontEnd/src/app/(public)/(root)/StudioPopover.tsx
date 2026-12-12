"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./StudioPopover.module.css";

const PLATE_W = 1774;
const PLATE_H = 887;

export type PopoverRow = { label: string; value: ReactNode };

/**
 * A small smoked-glass info card pinned to an object in the studio photo
 * (map city, router, IoT board, cable). Non-modal: Escape or the close button
 * dismisses it, and it docks to the bottom edge of the scene on narrow screens.
 */
export function StudioPopover({
  x,
  y,
  title,
  detail,
  rows,
  badge,
  note,
  closeLabel,
  tone = "#8fd0ff",
  onClose,
  id,
  side,
}: {
  /** Anchor in plate pixels. */
  x: number;
  y: number;
  title: string;
  detail?: string;
  rows: PopoverRow[];
  badge?: string;
  note?: string;
  closeLabel: string;
  tone?: string;
  onClose: () => void;
  id?: string;
  /** Which side of the anchor the card opens on (default: away from the nearer edge). */
  side?: "left" | "right";
}) {
  const card = useRef<HTMLDivElement>(null);
  const latest = useRef(onClose);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 768px)").matches,
  );
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    // Focus the card itself (screen readers announce it; no focus ring on a pointer open).
    card.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") latest.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const right = side ? side === "left" : x > PLATE_W * 0.55;
  const below = y < PLATE_H * 0.32;
  const content = (
    <div
      ref={card}
      id={id}
      tabIndex={-1}
      role="dialog"
      aria-modal={isMobile || undefined}
      aria-label={title}
      className={isMobile ? `${styles.popover} ${styles.modal}` : styles.popover}
      data-side={isMobile ? undefined : right ? "left" : "right"}
      data-below={isMobile ? undefined : below}
      style={
        isMobile
          ? undefined
          : {
              left: `${((x / PLATE_W) * 100).toFixed(2)}%`,
              top: `${((y / PLATE_H) * 100).toFixed(2)}%`,
            }
      }
      data-studio-popover
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className={styles.head}>
        <i className={styles.dot} style={{ background: tone, boxShadow: `0 0 8px ${tone}` }} />
        <strong>{title}</strong>
        {badge && <span className={styles.badge}>{badge}</span>}
        <button type="button" className={styles.close} aria-label={closeLabel} onClick={onClose}>
          <X aria-hidden="true" />
        </button>
      </div>
      {detail && <p className={styles.detail}>{detail}</p>}
      <dl className={styles.rows}>
        {rows.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      {note && <p className={styles.note}>{note}</p>}
    </div>
  );

  if (isMobile && typeof document !== "undefined") {
    return createPortal(
      <div
        className={styles.backdrop}
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        {content}
      </div>,
      document.body,
    );
  }

  return content;
}

/** A one-line hover label (city names on the map). */
export function StudioTip({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <span
      className={styles.tip}
      role="tooltip"
      style={{
        left: `${((x / PLATE_W) * 100).toFixed(2)}%`,
        top: `${((y / PLATE_H) * 100).toFixed(2)}%`,
      }}
    >
      {text}
    </span>
  );
}
