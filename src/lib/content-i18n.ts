import type { Locale } from "@/i18n/config";

/**
 * Editable translations of the CMS text (English and Indonesian). Mirrors the backend's
 * translations.config.ts: `kind` decides which input the admin editor shows.
 */
export type TranslatableField = {
  key: string;
  label: string;
  kind: "text" | "textarea" | "rich";
  hint?: string;
};

export const TRANSLATABLE_FIELDS: Record<string, TranslatableField[]> = {
  post: [
    { key: "title", label: "Title", kind: "text" },
    { key: "summary", label: "Summary", kind: "textarea" },
    { key: "content", label: "Content", kind: "rich" },
    { key: "seoTitle", label: "SEO title", kind: "text" },
    { key: "metaDescription", label: "Meta description", kind: "textarea" },
  ],
  project: [
    { key: "title", label: "Title", kind: "text" },
    { key: "summary", label: "Summary", kind: "textarea" },
    { key: "content", label: "Content", kind: "rich" },
    { key: "category", label: "Category", kind: "text" },
    { key: "seoTitle", label: "SEO title", kind: "text" },
    { key: "metaDescription", label: "Meta description", kind: "textarea" },
  ],
  education: [
    { key: "degree", label: "Degree", kind: "text" },
    { key: "field", label: "Field of study", kind: "text" },
    { key: "location", label: "Location", kind: "text" },
    { key: "description", label: "Description", kind: "textarea" },
  ],
  skill: [
    { key: "name", label: "Name", kind: "text" },
    { key: "description", label: "Description", kind: "textarea" },
    { key: "details", label: "Details", kind: "textarea" },
  ],
  experience: [
    { key: "position", label: "Position", kind: "text" },
    { key: "location", label: "Location", kind: "text" },
    {
      key: "description",
      label: "Description",
      kind: "textarea",
      hint: "One item per line, same as the original.",
    },
    {
      key: "achievements",
      label: "Achievements",
      kind: "textarea",
      hint: "One item per line, same as the original.",
    },
  ],
  course: [
    { key: "name", label: "Course name", kind: "text" },
    { key: "description", label: "Description", kind: "textarea" },
  ],
  courseMaterial: [
    { key: "phase", label: "Phase", kind: "text" },
    { key: "title", label: "Title", kind: "text" },
    { key: "overview", label: "Overview", kind: "textarea" },
    { key: "objectives", label: "Learning outcomes", kind: "textarea", hint: "One item per line." },
    { key: "topics", label: "Core topics", kind: "textarea", hint: "One item per line." },
    { key: "activity", label: "Activity", kind: "textarea" },
    { key: "deliverable", label: "Deliverable", kind: "textarea" },
    { key: "assessment", label: "Assessment", kind: "textarea" },
    { key: "readingScope", label: "Reading scope", kind: "text" },
  ],
  certification: [
    { key: "name", label: "Name", kind: "text" },
    { key: "issuer", label: "Issuer", kind: "text" },
  ],
  category: [
    { key: "name", label: "Name", kind: "text" },
    { key: "description", label: "Description", kind: "textarea" },
  ],
  seo: [
    { key: "title", label: "Title", kind: "text" },
    { key: "description", label: "Description", kind: "textarea" },
  ],
};

export type TranslationMap = Record<string, Record<string, string>>;

const API_URL = process.env.API_URL || "http://localhost:3000/api";

// Every public page asks for several content types, so answers are kept for a
// few seconds; an admin's edit shows up almost immediately either way.
const CACHE_MS = 15_000;
const cache = new Map<string, { at: number; value: TranslationMap }>();

/** Server-side: every translation into `locale` of one content type, keyed by record id. */
export async function fetchTranslations(entity: string, locale: Locale): Promise<TranslationMap> {
  const key = `${entity}:${locale}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const value = await requestTranslations(entity, locale);
  if (value) cache.set(key, { at: Date.now(), value });
  return value ?? {};
}

async function requestTranslations(entity: string, locale: Locale): Promise<TranslationMap | null> {
  try {
    const res = await fetch(
      `${API_URL}/translations/${encodeURIComponent(entity)}?locale=${locale}`,
      {
        cache: "no-store",
      },
    );
    if (!res.ok) return null;
    return (await res.json()) as TranslationMap;
  } catch {
    return null;
  }
}

/**
 * Replaces the translated fields of each record, leaving every field with no
 * translation as originally written. Records are matched by `id`.
 */
export async function localizeRecords<T extends { id: string }>(
  entity: string,
  records: T[],
  locale: Locale,
): Promise<T[]> {
  if (records.length === 0) return records;
  const translations = await fetchTranslations(entity, locale);
  return records.map((record) => {
    const fields = translations[record.id];
    return fields ? { ...record, ...fields } : record;
  });
}
