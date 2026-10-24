// "Hide the button" lasts until the page is reloaded: the flag lives only in
// memory, so a refresh or a new visit brings the button back, while moving
// between pages of the site (no reload) keeps it hidden. The footer link
// restores it right away. The two components talk through this flag plus a
// window event, so neither needs the other's state.

export const VISIBILITY_EVENT = "a11y-button-visibility";

let hidden = false;

export function isButtonHidden(): boolean {
  return hidden;
}

export function setButtonHidden(next: boolean): void {
  hidden = next;
  window.dispatchEvent(new Event(VISIBILITY_EVENT));
}
