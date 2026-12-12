import { useCallback, useRef } from "react";

import type { MaterialCheckReason } from "@/lib/material-check";

// MaterialFileLink tells the page's dialogs why a file won't open with a
// window event: the links and the dialogs sit in different parts of a server
// rendered page, so there's no shared parent to hold a context.
const EVENT = "material-unavailable";

export function announceMaterialUnavailable(reason: MaterialCheckReason) {
  window.dispatchEvent(new CustomEvent<MaterialCheckReason>(EVENT, { detail: reason }));
}

/** Subscribe to the announcements; returns the unsubscribe function. */
export function onMaterialUnavailable(listener: (reason: MaterialCheckReason) => void) {
  const handler = (event: Event) => listener((event as CustomEvent<MaterialCheckReason>).detail);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}

/**
 * A dialog opened from an event has no Dialog.Trigger for Radix to hand focus
 * back to, so remember what had focus (the link that was clicked) and return
 * there on close instead of dropping keyboard users at the top of the page.
 */
export function useReturnFocus() {
  const ref = useRef<HTMLElement | null>(null);
  const remember = useCallback(() => {
    ref.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }, []);
  const onCloseAutoFocus = useCallback((event: Event) => {
    const target = ref.current;
    ref.current = null;
    if (!target?.isConnected) return;
    event.preventDefault();
    target.focus();
  }, []);
  return { remember, onCloseAutoFocus };
}
