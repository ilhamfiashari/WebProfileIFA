// "Hide the button" is a per-tab-session choice: it comes back on the next
// visit, and the footer link restores it right away. The two components talk
// through this flag plus a window event, so neither needs the other's state.

const KEY = "a11y-button-hidden";
export const VISIBILITY_EVENT = "a11y-button-visibility";

export function isButtonHidden(): boolean {
  try {
    return window.sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setButtonHidden(hidden: boolean): void {
  try {
    if (hidden) window.sessionStorage.setItem(KEY, "1");
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Blocked storage: the choice just doesn't outlive this page view.
  }
  window.dispatchEvent(new Event(VISIBILITY_EVENT));
}
