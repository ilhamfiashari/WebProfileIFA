"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import styles from "./WindowStudio.module.css";

export function StudioObjectPanel({ kind, title, locale, onClose, children }: {
  kind: "keyboard" | "lamp";
  title: string;
  locale: "en" | "id";
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = panel.current;
    if (!dialog) return;
    // Small scenes clip overlays to the desk. The modal top layer escapes that crop.
    if (window.matchMedia("(max-width: 999px)").matches) dialog.showModal();
    else dialog.show();
    const dismiss = (event: PointerEvent) => {
      if (!dialog.contains(event.target as Node)) dialog.close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !dialog.matches(":modal")) dialog.close();
    };
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", escape);
    };
  }, []);

  return (
    <dialog ref={panel} className={styles.objectPanel} data-ui
      data-lamp-panel={kind === "lamp" ? "" : undefined}
      data-keyboard-panel={kind === "keyboard" ? "" : undefined}
      aria-label={title} onClose={onClose}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
          event.currentTarget.close();
        }
      }}>
      <div className={styles.panelHeader}>
        <strong>{title}</strong>
        <button type="button" className={styles.panelClose} aria-label={locale === "en" ? "Close" : "Tutup"}
          onClick={() => panel.current?.close()}><X size={17} aria-hidden /></button>
      </div>
      {children}
    </dialog>
  );
}
