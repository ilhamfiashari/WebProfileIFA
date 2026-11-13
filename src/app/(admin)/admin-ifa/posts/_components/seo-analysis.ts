import { msg } from "@/i18n/translate";

/**
 * A small, honest SEO check for a post: rules of thumb that can be measured
 * from the fields on screen. It is guidance, not a ranking prediction.
 */
export type SeoInput = {
  title: string;
  slug: string;
  summary: string;
  metaDescription: string;
  content: string;
  tags: string[];
  image: string;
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

export function countWords(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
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
  return haystack.toLowerCase().includes(keyword.toLowerCase());
}

export function analyzeSeo(input: SeoInput): { score: number; checks: SeoCheck[] } {
  const title = input.title.trim();
  const meta = (input.metaDescription || input.summary).trim();
  const words = countWords(input.content);
  // The first tag stands in for the focus keyword the writer cares about.
  const keyword = input.tags[0]?.trim() ?? "";
  const hasH2 = /^##\s+\S/m.test(input.content);
  const hasH3 = /^###\s+\S/m.test(input.content);
  const hasLink = /\[[^\]]+\]\((https?:\/\/|\/)[^)]+\)/.test(input.content);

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
      passed:
        keyword !== "" &&
        includesKeyword(title, keyword) &&
        (includesKeyword(meta, keyword) || includesKeyword(input.content, keyword)),
      bad: msg("Belum memakai keyword utama"),
      ok: msg("Mengandung keyword utama"),
      fix: msg("Jadikan tag pertama sebagai keyword utama, lalu pakai di judul dan di isi artikel atau meta description."),
      weight: 15,
    },
    {
      id: "slug",
      passed:
        input.slug.length > 0 && input.slug.length <= 60 && !/-(dan|yang|di|ke|untuk)-/.test(input.slug),
      bad: msg("Slug kurang ramah SEO"),
      ok: msg("URL ramah SEO (slug)"),
      fix: msg("Pendekkan slug (maksimal 60 karakter) dan buang kata sambung seperti dan, yang, di, ke."),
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
      fix: msg("Artikel baru {count} kata. Artikel di bawah {min} kata cenderung dianggap tipis."),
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
      passed: hasLink,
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
