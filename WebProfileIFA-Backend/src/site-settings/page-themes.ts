// Single source of truth for which themes each public page can offer.
// The frontend's own copy of these ids lives next to its page-theme switchers.
export const PAGE_THEME_IDS = {
  home: ['classic', 'window'],
  about: ['city', 'ocean'],
} as const;

export type ThemedPage = keyof typeof PAGE_THEME_IDS;
export const THEMED_PAGES = Object.keys(PAGE_THEME_IDS) as ThemedPage[];

export type PageThemeChoice = {
  // Themes a visitor may use on this page. Never empty, never repeated.
  enabled: string[];
  // The theme shown first. Always one of `enabled`.
  default: string;
};

export type PageThemes = Record<ThemedPage, PageThemeChoice>;

// Default themes when nothing is saved: every theme on, the home page
// opening on "classic" and the About page on the cyberpunk city ("city").
export const DEFAULT_PAGE_THEMES: PageThemes = {
  home: { enabled: ['classic', 'window'], default: 'classic' },
  about: { enabled: ['city', 'ocean'], default: 'city' },
};

/** Returns a message describing what is wrong with `choice`, or null if valid. */
export function pageThemeProblem(
  page: ThemedPage,
  choice: PageThemeChoice,
): string | null {
  const known: readonly string[] = PAGE_THEME_IDS[page];
  if (!Array.isArray(choice.enabled) || choice.enabled.length === 0) {
    return `${page}: at least one theme must stay enabled.`;
  }
  for (const id of choice.enabled) {
    if (typeof id !== 'string' || !known.includes(id)) {
      return `${page}: unknown theme "${String(id)}".`;
    }
  }
  if (new Set(choice.enabled).size !== choice.enabled.length) {
    return `${page}: themes must not be repeated.`;
  }
  if (!choice.enabled.includes(choice.default)) {
    return `${page}: the default theme must be one of the enabled themes.`;
  }
  return null;
}

/** Copy of the defaults, so callers can't mutate the shared constant. */
export function defaultPageThemes(): PageThemes {
  return {
    home: {
      ...DEFAULT_PAGE_THEMES.home,
      enabled: [...DEFAULT_PAGE_THEMES.home.enabled],
    },
    about: {
      ...DEFAULT_PAGE_THEMES.about,
      enabled: [...DEFAULT_PAGE_THEMES.about.enabled],
    },
  };
}
