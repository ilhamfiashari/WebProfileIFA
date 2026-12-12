// Remembers the last two pages the visitor was on (per tab, via
// sessionStorage) so an error screen can send them back to the page they were
// on *before* the broken one — history.back() can't do that: after a typed-in
// bad URL, a redirect or a reload it leads somewhere unrelated or off-site.

const KEY = "nav-trail";

type Trail = { prev: string | null; cur: string | null };

function read(): Trail {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null");
    if (parsed && typeof parsed === "object") {
      return {
        prev: typeof parsed.prev === "string" ? parsed.prev : null,
        cur: typeof parsed.cur === "string" ? parsed.cur : null,
      };
    }
  } catch {
    // Storage blocked or corrupt — behave as if nothing was recorded.
  }
  return { prev: null, cur: null };
}

export function recordVisit(path: string) {
  const trail = read();
  if (trail.cur === path) return;
  try {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ prev: trail.cur, cur: path }),
    );
  } catch {
    // Ignore — the back button just won't have a target.
  }
}

/** The page to return to from `current` (the path being shown right now).
 * Works whether or not `current` has been recorded yet: a child error screen
 * mounts before the layout-level tracker's effect runs. */
export function backTarget(current: string): string | null {
  const trail = read();
  if (trail.cur && trail.cur !== current) return trail.cur;
  if (trail.prev && trail.prev !== current) return trail.prev;
  return null;
}
