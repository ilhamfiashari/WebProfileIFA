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

/** Plain text fields, in the order the page shows them. */
export const ABOUT_TEXT_KEYS = [
  "heroLead",
  "heroAccent",
  "profile",
  "education",
  "contact",
  "research",
  "all",
  "developed",
  "details",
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
};

export type AboutOverrides = Record<AboutLocale, Partial<AboutContent>>;

export const EMPTY_ABOUT_OVERRIDES: AboutOverrides = { id: {}, en: {} };

/** Images under /images/courses/ that a research topic can show. */
export const ABOUT_TOPIC_IMAGES = [
  "algorithms-programming",
  "computer-networks",
  "computer-software-1",
  "computer-software-2",
  "computing-fundamentals",
  "cryptography",
  "cybersecurity",
  "digital-technology",
  "embedded-systems",
  "field-practice",
  "final-project",
  "informatics-orientation",
  "network-security",
  "operating-systems",
  "selected-topics",
  "software-security",
  "web-programming",
] as const;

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
  return diff;
}
