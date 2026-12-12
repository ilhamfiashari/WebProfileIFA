import { aboutCopy } from "@/i18n/dictionary/about";

// The About page's editable copy. The built-in text lives in
// i18n/dictionary/about.ts (Indonesian and English); the admin saves only the
// fields they changed, per language, and this module merges them over it.

export type AboutLocale = "id" | "en";

export type AboutEducationItem = {
  degree: string;
  institution: string;
  field: string;
  years: string;
};

export type AboutTopic = { title: string; detail: string; image: string };

/**
 * A short preview of a steganography project. `image` names the artwork under
 * /images/stego/ (`<image>-frames.webp`, `<image>-result.webp`); `published:
 * false` keeps an unreleased project off the public page.
 */
export type AboutStegoProject = {
  title: string;
  medium: string;
  summary: string;
  method: string;
  image: string;
  published: boolean;
};

/** Plain text fields, in the order the page shows them. */
export const ABOUT_TEXT_KEYS = [
  "heroLead",
  "heroAccent",
  "profile",
  "education",
  "contact",
  "research",
  "all",
  "stego",
  "stegoLead",
  "collaboration",
  "writing",
  "writingDetail",
  "projects",
  "projectsDetail",
  "expertise",
  "expertiseDetail",
] as const;

export type AboutTextKey = (typeof ABOUT_TEXT_KEYS)[number];

export type AboutContent = Record<AboutTextKey, string> & {
  educationHistory: AboutEducationItem[];
  topics: AboutTopic[];
  stegoProjects: AboutStegoProject[];
};

/** What the API serves: per-language overrides, plus the section's master switch (absent = on). */
export type AboutOverrides = Record<AboutLocale, Partial<AboutContent>> & {
  stegoEnabled?: boolean;
};

export const EMPTY_ABOUT_OVERRIDES: AboutOverrides = { id: {}, en: {} };

/** Artwork under /images/stego/, with how many animation frames its sprite holds. */
export const ABOUT_STEGO_IMAGES = {
  candlestick: 1,
  ninja: 1,
  kora: 1,
  hutan: 1,
  windmill: 4,
  skyline: 4,
  cat: 4,
  farm: 1,
} as const;

export type AboutStegoImage = keyof typeof ABOUT_STEGO_IMAGES;

export function stegoFrameCount(image: string): number {
  return (ABOUT_STEGO_IMAGES as Record<string, number>)[image] ?? 1;
}

const IMAGE_SLUG = /^[a-z0-9-]{1,60}$/;

const isString = (value: unknown): value is string => typeof value === "string";

function isEducationItem(value: unknown): value is AboutEducationItem {
  const v = value as Record<string, unknown> | null;
  return (
    !!v && isString(v.degree) && isString(v.institution) && isString(v.field) && isString(v.years)
  );
}

function isTopic(value: unknown): value is AboutTopic {
  const v = value as Record<string, unknown> | null;
  return (
    !!v && isString(v.title) && isString(v.detail) && isString(v.image) && IMAGE_SLUG.test(v.image)
  );
}

function isStegoProject(value: unknown): value is AboutStegoProject {
  const v = value as Record<string, unknown> | null;
  return (
    !!v &&
    isString(v.title) &&
    isString(v.medium) &&
    isString(v.summary) &&
    isString(v.method) &&
    isString(v.image) &&
    Object.hasOwn(ABOUT_STEGO_IMAGES, v.image) &&
    typeof v.published === "boolean"
  );
}

/** The built-in copy for one language, limited to the editable fields. */
export function defaultAboutContent(locale: AboutLocale): AboutContent {
  const source = aboutCopy[locale];
  const text = Object.fromEntries(ABOUT_TEXT_KEYS.map((key) => [key, source[key]])) as Record<
    AboutTextKey,
    string
  >;
  return {
    ...text,
    educationHistory: source.educationHistory.map((item) => ({ ...item })),
    topics: source.topics.map((topic) => ({ ...topic })),
    stegoProjects: source.stegoProjects.map((project) => ({ ...project })),
  };
}

/**
 * Built-in copy with the admin's overrides applied. A blank text, or an empty
 * list, counts as "not overridden", and a malformed value is ignored rather
 * than trusted: the public page must keep rendering whatever the API returns.
 */
export function mergeAboutContent(
  base: AboutContent,
  override: Partial<AboutContent> | null | undefined,
): AboutContent {
  const merged: AboutContent = {
    ...base,
    educationHistory: base.educationHistory,
    topics: base.topics,
    stegoProjects: base.stegoProjects,
  };
  if (!override) return merged;
  for (const key of ABOUT_TEXT_KEYS) {
    const value = override[key];
    if (isString(value) && value.trim()) merged[key] = value;
  }
  if (Array.isArray(override.educationHistory)) {
    const items = override.educationHistory.filter(isEducationItem);
    if (items.length) merged.educationHistory = items;
  }
  if (Array.isArray(override.topics)) {
    const topics = override.topics.filter(isTopic);
    if (topics.length) merged.topics = topics;
  }
  if (Array.isArray(override.stegoProjects)) {
    // An empty list is a valid override: it hides the whole section.
    merged.stegoProjects = override.stegoProjects.filter(isStegoProject);
  }
  return merged;
}

/** Only the fields of `edited` that differ from `base` — what gets saved. */
export function diffAboutContent(base: AboutContent, edited: AboutContent): Partial<AboutContent> {
  const diff: Partial<AboutContent> = {};
  for (const key of ABOUT_TEXT_KEYS) {
    if (edited[key].trim() && edited[key] !== base[key]) diff[key] = edited[key];
  }
  if (
    edited.educationHistory.length &&
    JSON.stringify(edited.educationHistory) !== JSON.stringify(base.educationHistory)
  ) {
    diff.educationHistory = edited.educationHistory;
  }
  if (edited.topics.length && JSON.stringify(edited.topics) !== JSON.stringify(base.topics)) {
    diff.topics = edited.topics;
  }
  if (JSON.stringify(edited.stegoProjects) !== JSON.stringify(base.stegoProjects)) {
    diff.stegoProjects = edited.stegoProjects;
  }
  return diff;
}
