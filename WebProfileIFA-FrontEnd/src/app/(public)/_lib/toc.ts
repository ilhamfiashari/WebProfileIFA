import { slugify as transliterate } from "transliteration";

export type TocItem = {
  id: string;
  text: string;
  level: 2 | 3;
};

function slugifyHeading(value: string): string {
  return transliterate(value.replace(/&/g, " and "), {
    lowercase: true,
    separator: "-",
  }).replace(/--+/g, "-");
}

function stripInlineMarkdown(raw: string): string {
  return raw
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/\s+#+\s*$/, "")
    .trim();
}

/**
 * Extracts h2/h3 headings from raw markdown while skipping fenced code blocks,
 * producing ids that match the exact slugify logic in `src/components/mdx.tsx`.
 */
export function extractTocHeadings(markdown: string): TocItem[] {
  const items: TocItem[] = [];
  let inFence = false;

  for (const line of markdown.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (/^(```|~~~)/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = /^(#{2,3})\s+(.+)$/.exec(trimmed);
    if (!match) continue;
    const level = match[1].length as 2 | 3;
    const text = stripInlineMarkdown(match[2]);
    if (!text) continue;
    const id = slugifyHeading(text);
    if (!id) continue;
    items.push({ id, text, level });
  }

  return items;
}
