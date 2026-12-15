export type PageThemes = {
  home: { enabled: string[]; default: string };
  about: { enabled: string[]; default: string };
};

// What the site does when nothing is saved (or the backend can't be reached):
// every theme on, home opens on "classic", About on the cyberpunk city ("city").
export const DEFAULT_PAGE_THEMES: PageThemes = {
  home: { enabled: ["classic", "window"], default: "classic" },
  about: { enabled: ["city", "ocean"], default: "city" },
};

/** Keeps only the ids this page knows, and falls back to the defaults when the
 * saved value would leave nothing to show. */
export function sanitizePageThemes(raw: Partial<PageThemes> | null | undefined): PageThemes {
  const pick = (page: keyof PageThemes, known: readonly string[]) => {
    const fallback = DEFAULT_PAGE_THEMES[page];
    const enabled = (raw?.[page]?.enabled ?? []).filter((id) => known.includes(id));
    if (enabled.length === 0) return fallback;
    const chosen = raw?.[page]?.default ?? "";
    return { enabled, default: enabled.includes(chosen) ? chosen : (enabled[0] ?? fallback.default) };
  };
  return { home: pick("home", ["classic", "window"]), about: pick("about", ["city", "ocean"]) };
}
