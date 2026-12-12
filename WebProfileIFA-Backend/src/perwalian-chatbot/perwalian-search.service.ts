import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { tableSeparatorIndex } from './document-extractors/table-chunker';
import { type QueryVector, fromBytes } from './perwalian-embedding.service';

export type SearchHit = {
  documentId: string;
  documentTitle: string;
  page: number | null;
  chunkIndex: number;
  content: string;
  score: number;
};

/** What the answer is actually built from: a hit widened to the whole page
 * (or the whole table) it came from, so a list split across chunks is shown
 * in full rather than whichever part happened to score best. */
export type ContextBlock = {
  documentId: string;
  documentTitle: string;
  page: number | null;
  content: string;
  score: number;
};

// A short, deliberately conservative stopword list: only very common
// Indonesian function words that add noise without adding meaning. Missing
// one just means it's scored like any other low-IDF term — not a bug.
const STOPWORDS = new Set([
  'yang',
  'dan',
  'di',
  'ke',
  'dari',
  'untuk',
  'pada',
  'dengan',
  'atau',
  'adalah',
  'ini',
  'itu',
  'dalam',
  'akan',
  'juga',
  'ada',
  'tidak',
  'apa',
  'aja',
  'saja',
  'bagaimana',
  'gimana',
  'yaitu',
  'sebagai',
  'oleh',
  'karena',
  'jika',
  'maka',
  'saya',
  'aku',
  'kamu',
  'kami',
  'kita',
  'ya',
  'mau',
  'ingin',
  // "Saya ingin mengambil …" is how students phrase almost any course
  // question; as a query word it matches every "dianjurkan mengambil MK"
  // line in the curriculum instead of anything about the topic.
  'mengambil',
  'ambil',
  'bisa',
  'tolong',
]);

// Campus shorthand students type versus the full wording documents use (and
// vice versa). Applied to both queries and chunks, so "mk" finds "Mata
// Kuliah" and a document that only says "MK" is found by "mata kuliah".
const EXPANSIONS: Record<string, string[]> = {
  mk: ['mata', 'kuliah'],
  matkul: ['mata', 'kuliah'],
  ta: ['tugas', 'akhir'],
  skripsi: ['tugas', 'akhir'],
  kp: ['kerja', 'praktik'],
  pkl: ['praktik', 'kerja', 'lapangan'],
  magang: ['praktik', 'kerja'],
  ipk: ['indeks', 'prestasi', 'kumulatif'],
  ips: ['indeks', 'prestasi', 'semester'],
  krs: ['kartu', 'rencana', 'studi'],
  khs: ['kartu', 'hasil', 'studi'],
  mbkm: ['merdeka', 'belajar', 'kampus'],
  kkn: ['kuliah', 'kerja', 'nyata'],
  tpb: ['tahap', 'persiapan', 'bersama'],
  sempro: ['seminar', 'proposal'],
  semhas: ['seminar', 'hasil'],
  prasyarat: ['prerequisite'],
  prerequisite: ['prasyarat'],
  cumlaude: ['pujian'],
  sanksi: ['hukuman'],
  hukuman: ['sanksi'],
  pelanggaran: ['melanggar'],
  melanggar: ['pelanggaran'],
  elective: ['pilihan'],
  dosbing: ['dosen', 'pembimbing'],
  doswal: ['dosen', 'wali'],
};

// Indonesian clitics that don't change what a word means for search:
// "syaratnya" is "syarat", "bisakah" is "bisa".
const CLITIC = /(nya|lah|kah|pun)$/;

function normalizeToken(token: string): string {
  return token.length > 5 ? token.replace(CLITIC, '') : token;
}

/** Content words in order, as written — no expansions. */
function baseTokens(text: string): string[] {
  if (typeof text !== 'string') return [];
  return text
    .slice(0, 4000)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((raw) => raw.length > 1 && !STOPWORDS.has(raw))
    .map(normalizeToken);
}

export function tokenize(text: string): string[] {
  return baseTokens(text).flatMap((token) => [
    token,
    ...(EXPANSIONS[token] ?? []),
  ]);
}

function bigrams(tokens: string[]): Set<string> {
  const pairs = new Set<string>();
  const bound = Array.isArray(tokens) ? Math.min(tokens.length, 512) : 0;
  for (let i = 1; i < bound; i++) {
    pairs.add(`${tokens[i - 1]} ${tokens[i]}`);
  }
  return pairs;
}

const BM25_K1 = 1.5;
const BM25_B = 0.75;
// A query word in a chunk's first line (its page heading or table title,
// e.g. "Mata Kuliah Pilihan Bidang Minat KSMI") says much more about what
// the chunk is than the same word somewhere in its body.
const HEADING_WEIGHT = 0.8;
// Two query words appearing side by side ("disiplin berat") pin down the
// passage far better than the same words scattered across a page where one
// of them ("disiplin") appears everywhere anyway.
const PHRASE_WEIGHT = 1.2;
// Context blocks scoring far below the best one are more likely to distract
// the model than to help it.
const MIN_RELATIVE_SCORE = 0.3;
const MAX_BLOCK_CHARS = 7000;
const MAX_TOTAL_CONTEXT_CHARS = 16000;
// Reciprocal Rank Fusion: each ranking contributes 1/(k + rank). k=60 is
// the standard constant — it keeps one list's #1 from drowning out a chunk
// both lists agree is good.
const RRF_K = 60;
const FUSION_CANDIDATES = 20;
// Below this cosine similarity a chunk is about something else entirely —
// without the floor, "halo" would still "find" its nearest neighbours.
// Calibrated on gemini-embedding-001@768: on-topic questions score 0.71+
// against their passages, gibberish and off-corpus questions 0.63 or less.
export const SEMANTIC_FLOOR = 0.66;

type IndexedChunk = {
  documentId: string;
  documentTitle: string;
  page: number | null;
  chunkIndex: number;
  content: string;
  vector?: Float32Array | null;
};

/**
 * Hybrid retrieval over PerwalianDocumentChunk rows: BM25 (exact words,
 * course codes, abbreviations) fused with embedding similarity (meaning —
 * "sanksi pelanggaran berat" finds "bentuk hukuman disiplin berat"), scored
 * in application code rather than a SQLite FTS5/vector extension (see the
 * schema comment on PerwalianDocumentChunk). Without a query vector (AI off
 * or the embedding call failed) it is BM25 alone. Loads every published,
 * ready chunk on each call — fine at the scale this chatbot's document set
 * is expected to stay at.
 */
@Injectable()
export class PerwalianSearchService {
  constructor(private readonly prisma: PrismaService) {}

  async retrieve(
    query: string,
    queryVector: QueryVector | null = null,
    topK = 12,
    maxBlocks = 6,
  ): Promise<{ hits: SearchHit[]; contexts: ContextBlock[] }> {
    if (tokenize(query).length === 0 && !queryVector) {
      return { hits: [], contexts: [] };
    }

    const rows = await this.prisma.perwalianDocumentChunk.findMany({
      where: { document: { published: true, status: 'Ready' } },
      select: {
        content: true,
        page: true,
        chunkIndex: true,
        documentId: true,
        document: { select: { title: true } },
        embedding: queryVector !== null,
        embeddingModel: queryVector !== null,
      },
      orderBy: [{ documentId: 'asc' }, { chunkIndex: 'asc' }],
    });
    const chunks: IndexedChunk[] = rows.map((row) => ({
      documentId: row.documentId,
      documentTitle: row.document.title,
      page: row.page,
      chunkIndex: row.chunkIndex,
      content: row.content,
      vector:
        queryVector && row.embedding && row.embeddingModel === queryVector.model
          ? fromBytes(row.embedding)
          : null,
    }));
    if (chunks.length === 0) return { hits: [], contexts: [] };

    const hits = rankChunks(chunks, query, queryVector?.vector ?? null).slice(
      0,
      topK,
    );
    return { hits, contexts: expandHits(chunks, hits, maxBlocks) };
  }
}

function dot(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

const chunkKey = (chunk: IndexedChunk) =>
  `${chunk.documentId}:${chunk.chunkIndex}`;

/** BM25 alone, or BM25 fused with semantic similarity when the query and
 * (some of) the chunks have vectors from the same model. */
export function rankChunks(
  chunks: IndexedChunk[],
  query: string,
  queryVector: Float32Array | null,
): SearchHit[] {
  const lexical = scoreChunks(chunks, query);
  if (!queryVector || !chunks.some((chunk) => chunk.vector)) return lexical;

  const semantic = chunks
    .filter((chunk) => chunk.vector)
    .map((chunk) => ({
      chunk,
      similarity: dot(chunk.vector as Float32Array, queryVector),
    }))
    .filter((entry) => entry.similarity >= SEMANTIC_FLOOR)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, FUSION_CANDIDATES);

  const fused = new Map<string, { chunk: IndexedChunk; score: number }>();
  const add = (chunk: IndexedChunk, rank: number) => {
    const key = chunkKey(chunk);
    const entry = fused.get(key) ?? { chunk, score: 0 };
    entry.score += 1 / (RRF_K + rank + 1);
    fused.set(key, entry);
  };
  lexical.slice(0, FUSION_CANDIDATES).forEach((hit, rank) => add(hit, rank));
  semantic.forEach((entry, rank) => add(entry.chunk, rank));

  return [...fused.values()]
    .sort((a, b) => b.score - a.score)
    .map(({ chunk, score }) => ({
      documentId: chunk.documentId,
      documentTitle: chunk.documentTitle,
      page: chunk.page,
      chunkIndex: chunk.chunkIndex,
      content: chunk.content,
      score,
    }));
}

export function scoreChunks(
  chunks: IndexedChunk[],
  query: string,
): SearchHit[] {
  const queryTerms = [...new Set(tokenize(query))];
  const queryPhrases = bigrams(baseTokens(query));
  const docTokens = chunks.map((chunk) => tokenize(chunk.content));
  const headingTokens = chunks.map(
    (chunk) => new Set(tokenize(chunk.content.split('\n', 1)[0])),
  );
  const docLengths = docTokens.map((tokens) => tokens.length);
  const avgDocLength =
    docLengths.reduce((sum, len) => sum + len, 0) /
    Math.max(docLengths.length, 1);

  const docFrequency = new Map<string, number>();
  for (const tokens of docTokens) {
    for (const term of new Set(tokens)) {
      docFrequency.set(term, (docFrequency.get(term) ?? 0) + 1);
    }
  }
  const n = chunks.length;
  const idf = new Map<string, number>();
  for (const term of queryTerms) {
    const df = docFrequency.get(term) ?? 0;
    idf.set(term, Math.log((n - df + 0.5) / (df + 0.5) + 1));
  }

  return chunks
    .map((chunk, index) => {
      const tokens = docTokens[index];
      const length = docLengths[index];
      const termCounts = new Map<string, number>();
      for (const token of tokens) {
        termCounts.set(token, (termCounts.get(token) ?? 0) + 1);
      }

      let score = 0;
      let matched = 0;
      for (const term of queryTerms) {
        const freq = termCounts.get(term) ?? 0;
        if (freq === 0) continue;
        matched++;
        const numerator = freq * (BM25_K1 + 1);
        const denominator =
          freq +
          BM25_K1 *
            (1 - BM25_B + (BM25_B * length) / Math.max(avgDocLength, 1));
        score += (idf.get(term) ?? 0) * (numerator / denominator);
        if (headingTokens[index].has(term)) {
          score += (idf.get(term) ?? 0) * HEADING_WEIGHT;
        }
      }
      if (queryPhrases.size > 0 && score > 0) {
        for (const phrase of bigrams(baseTokens(chunk.content))) {
          if (!queryPhrases.has(phrase)) continue;
          const [first, second] = phrase.split(' ');
          score +=
            (((idf.get(first) ?? 0) + (idf.get(second) ?? 0)) / 2) *
            PHRASE_WEIGHT;
        }
      }
      // Matching most of what was asked beats matching one word very often.
      score *= 0.5 + (0.5 * matched) / queryTerms.length;

      return {
        documentId: chunk.documentId,
        documentTitle: chunk.documentTitle,
        page: chunk.page,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        score,
      };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score);
}

/** Lines up to and including a table chunk's `| --- |` row — shared by
 * every chunk cut from the same table, so it identifies that table. */
function tablePrefix(content: string): string | null {
  const separator = tableSeparatorIndex(content);
  return separator < 0
    ? null
    : content
        .split('\n')
        .slice(0, separator + 1)
        .join('\n');
}

function groupKey(chunk: IndexedChunk): string {
  if (chunk.page !== null) return `${chunk.documentId}:page:${chunk.page}`;
  const prefix = tablePrefix(chunk.content);
  return prefix !== null
    ? `${chunk.documentId}:table:${prefix}`
    : `${chunk.documentId}:chunk:${chunk.chunkIndex}`;
}

/** Joins text chunks cut with overlap (see text-chunker.ts) without
 * repeating the overlapping stretch. */
function joinOverlapping(a: string, b: string): string {
  for (let k = Math.min(a.length, b.length, 400); k >= 20; k--) {
    if (a.endsWith(b.slice(0, k))) return a + b.slice(k);
  }
  return `${a}\n${b}`;
}

/** Stitches a group's chunks (in document order) back into one piece: rows
 * of the same table under a single header, overlapping text de-duplicated. */
export function mergeChunkContents(contents: string[]): string {
  const pieces: string[] = [];
  for (const content of contents) {
    const last = pieces[pieces.length - 1];
    if (last !== undefined) {
      const prefix = tablePrefix(content);
      const lastPrefix = tablePrefix(last);
      if (prefix !== null && prefix === lastPrefix) {
        pieces[pieces.length - 1] =
          `${last}\n${content.slice(prefix.length + 1)}`;
        continue;
      }
      if (prefix === null && lastPrefix === null) {
        pieces[pieces.length - 1] = joinOverlapping(last, content);
        continue;
      }
    }
    pieces.push(content);
  }
  return pieces.join('\n\n');
}

function truncateAtLine(content: string, maxChars: number): string {
  if (content.length <= maxChars) return content;
  const cut = content.lastIndexOf('\n', maxChars);
  return `${content.slice(0, cut > 0 ? cut : maxChars)}\n…`;
}

export function expandHits(
  chunks: IndexedChunk[],
  hits: SearchHit[],
  maxBlocks: number,
): ContextBlock[] {
  if (hits.length === 0) return [];
  const bestScore = hits[0].score;
  const members = new Map<string, IndexedChunk[]>();
  for (const chunk of chunks) {
    const key = groupKey(chunk);
    const list = members.get(key) ?? [];
    list.push(chunk);
    members.set(key, list);
  }

  const blocks: ContextBlock[] = [];
  const seen = new Set<string>();
  let totalChars = 0;
  for (const hit of hits) {
    if (blocks.length >= maxBlocks) break;
    if (blocks.length > 0 && hit.score < bestScore * MIN_RELATIVE_SCORE) break;
    const key = groupKey(hit);
    if (seen.has(key)) continue;
    seen.add(key);

    let group = members.get(key) ?? [hit];
    // A page-less, non-table chunk (Google Docs text) has no natural unit
    // beyond itself — its immediate neighbours are the closest thing.
    if (key.includes(':chunk:')) {
      group = chunks.filter(
        (chunk) =>
          chunk.documentId === hit.documentId &&
          Math.abs(chunk.chunkIndex - hit.chunkIndex) <= 1,
      );
    }
    const content = truncateAtLine(
      mergeChunkContents(
        [...group]
          .sort((a, b) => a.chunkIndex - b.chunkIndex)
          .map((chunk) => chunk.content),
      ),
      Math.min(MAX_BLOCK_CHARS, MAX_TOTAL_CONTEXT_CHARS - totalChars),
    );
    if (content.length < 20) break;
    totalChars += content.length;
    blocks.push({
      documentId: hit.documentId,
      documentTitle: hit.documentTitle,
      page: hit.page,
      content,
      score: hit.score,
    });
  }
  return blocks;
}
