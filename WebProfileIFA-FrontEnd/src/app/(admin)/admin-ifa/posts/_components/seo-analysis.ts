import { msg } from "@/i18n/translate";

/**
 * A small, honest SEO check for a post: rules of thumb that can be measured
 * from the fields on screen. It is guidance, not a ranking prediction.
 */
export type SeoInput = {
  title: string;
  seoTitle?: string;
  slug: string;
  summary: string;
  metaDescription: string;
  content: string;
  tags: string[];
  image: string;
  referenceUrls?: (string | undefined)[];
};

export type SeoCheck = {
  id: string;
  passed: boolean;
  /** Shown when passed ("Judul optimal (62 karakter)") */
  ok: string;
  /** One short line when it did not pass ("Judul terlalu pendek (12 karakter)"). */
  bad: string;
  /** Longer advice, shown under "Lihat Rekomendasi Detail". */
  fix: string;
  /** Values for the two sentences above. */
  values?: Record<string, string | number>;
  weight: number;
};

export const TITLE_MIN = 30;
export const TITLE_MAX = 70;
export const META_MIN = 70;
export const META_MAX = 160;
export const MIN_WORDS = 300;

function removeCodeBlocks(markdown: string): string {
  return markdown.replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[\t ]*(?=\n|$)|(?![\s\S]))/gm, "");
}

export function countWords(markdown: string): number {
  const text = removeCodeBlocks(markdown)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`|~-]/g, " ");
  return text.split(/\s+/).filter(Boolean).length;
}

/** About 200 words a minute for Indonesian technical writing; never less than 1. */
export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 200));
}

function includesKeyword(haystack: string, keyword: string) {
  return haystack.normalize("NFKC").toLowerCase().includes(keyword.normalize("NFKC").toLowerCase());
}

export function analyzeSeo(input: SeoInput): { score: number; checks: SeoCheck[] } {
  const title = input.seoTitle?.trim() || input.title.trim();
  const meta = input.metaDescription.trim() || input.summary.trim();
  const words = countWords(input.content);
  const prose = removeCodeBlocks(input.content).replace(/!\[[^\]]*\]\([^)]*\)/g, "");
  const hasKeyword = input.tags.some((tag) => {
    const keyword = tag.trim();
    return keyword && includesKeyword(title, keyword) &&
      (includesKeyword(meta, keyword) || includesKeyword(prose, keyword));
  });
  const hasH2 = /^ {0,3}##[\t ]+\S/m.test(prose);
  const hasH3 = /^ {0,3}###[\t ]+\S/m.test(prose);
  const hasLink =
    /\[[^\]]+\]\((?:https?:\/\/[^\s)]+|\/(?!\/)[^\s)]+)\)/i.test(prose) ||
    input.referenceUrls?.some((url) => /^https?:\/\/[^\s/]+/i.test(url?.trim() ?? ""));

  const checks: SeoCheck[] = [
    {
      id: "title",
      passed: title.length >= TITLE_MIN && title.length <= TITLE_MAX,
      bad: msg("Panjang judul perlu diperbaiki ({count} karakter)"),
      ok: msg("Judul optimal ({count} karakter)"),
      fix: msg("Panjang judul {count} karakter. Usahakan {min}–{max} karakter agar tidak terpotong di hasil pencarian."),
      values: { count: title.length, min: TITLE_MIN, max: TITLE_MAX },
      weight: 15,
    },
    {
      id: "meta",
      passed: meta.length >= META_MIN && meta.length <= META_MAX,
      bad: msg("Meta description perlu diperbaiki ({count} karakter)"),
      ok: msg("Meta description ({count} karakter)"),
      fix: msg("Meta description {count} karakter. Usahakan {min}–{max} karakter."),
      values: { count: meta.length, min: META_MIN, max: META_MAX },
      weight: 15,
    },
    {
      id: "keyword",
      passed: hasKeyword,
      bad: msg("Belum memakai keyword utama"),
      ok: msg("Mengandung keyword utama"),
      fix: msg("Gunakan salah satu tag topik di judul SEO dan di isi artikel atau deskripsi pencarian."),
      weight: 15,
    },
    {
      id: "slug",
      passed:
        input.slug.length <= 60 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug),
      bad: msg("Slug kurang ramah SEO"),
      ok: msg("URL ramah SEO (slug)"),
      fix: msg("Gunakan maksimal 60 karakter berupa huruf kecil atau angka dengan tanda hubung sebagai pemisah kata."),
      weight: 10,
    },
    {
      id: "headings",
      passed: hasH2 && hasH3,
      bad: msg("Heading H2 dan H3 belum lengkap"),
      ok: msg("Heading terstruktur (H2, H3)"),
      fix: msg("Pecah isi artikel dengan heading H2 dan H3 supaya mudah dipindai dan dipahami mesin pencari."),
      weight: 15,
    },
    {
      id: "length",
      passed: words >= MIN_WORDS,
      bad: msg("Artikel masih pendek ({count} kata)"),
      ok: msg("Panjang artikel cukup ({count} kata)"),
      fix: msg("Artikel berisi {count} kata. Untuk panduan ini, gunakan setidaknya {min} kata bila topiknya memerlukan penjelasan."),
      values: { count: words, min: MIN_WORDS },
      weight: 15,
    },
    {
      id: "image",
      passed: input.image.trim() !== "",
      bad: msg("Belum ada gambar utama"),
      ok: msg("Gambar utama terpasang"),
      fix: msg("Tambahkan gambar utama; gambar dipakai sebagai pratinjau saat artikel dibagikan."),
      weight: 10,
    },
    {
      id: "links",
      passed: Boolean(hasLink),
      bad: msg("Belum ada tautan"),
      ok: msg("Memuat tautan"),
      fix: msg("Tambahkan minimal satu tautan ke sumber atau artikel terkait."),
      weight: 5,
    },
  ];

  const total = checks.reduce((sum, check) => sum + check.weight, 0);
  const earned = checks.filter((check) => check.passed).reduce((sum, c) => sum + c.weight, 0);
  return { score: Math.round((earned / total) * 100), checks };
}

export function scoreLabel(score: number): { label: string; tone: "good" | "ok" | "bad" } {
  if (score >= 80) return { label: msg("Sangat Baik"), tone: "good" };
  if (score >= 55) return { label: msg("Cukup"), tone: "ok" };
  return { label: msg("Perlu Diperbaiki"), tone: "bad" };
}
