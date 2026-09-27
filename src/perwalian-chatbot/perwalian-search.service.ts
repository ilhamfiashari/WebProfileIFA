import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type SearchHit = {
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
  'bagaimana',
  'yaitu',
  'sebagai',
  'oleh',
  'karena',
  'jika',
  'maka',
  'saya',
  'kamu',
  'kami',
  'kita',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

const BM25_K1 = 1.5;
const BM25_B = 0.75;

/**
 * Plain-object BM25 over PerwalianDocumentChunk rows, scored in application
 * code rather than a SQLite FTS5 virtual table (see the schema comment on
 * PerwalianDocumentChunk for why). Loads every published, ready chunk on
 * each call — fine at the scale this chatbot's document set is expected to
 * stay at; if that ever stops being true, this is the function to replace
 * with FTS5 without touching any caller.
 */
@Injectable()
export class PerwalianSearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: string, topK = 5): Promise<SearchHit[]> {
    const queryTerms = tokenize(query);
    if (queryTerms.length === 0) return [];

    const chunks = await this.prisma.perwalianDocumentChunk.findMany({
      where: { document: { published: true, status: 'Ready' } },
      select: {
        id: true,
        content: true,
        page: true,
        documentId: true,
        document: { select: { title: true } },
      },
    });
    if (chunks.length === 0) return [];

    const docTokens = chunks.map((chunk) => tokenize(chunk.content));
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
    for (const term of new Set(queryTerms)) {
      const df = docFrequency.get(term) ?? 0;
      idf.set(term, Math.log((n - df + 0.5) / (df + 0.5) + 1));
    }

    const scored = chunks.map((chunk, index) => {
      const tokens = docTokens[index];
      const length = docLengths[index];
      const termCounts = new Map<string, number>();
      for (const token of tokens)
        termCounts.set(token, (termCounts.get(token) ?? 0) + 1);

      let score = 0;
      for (const term of queryTerms) {
        const freq = termCounts.get(term) ?? 0;
        if (freq === 0) continue;
        const numerator = freq * (BM25_K1 + 1);
        const denominator =
          freq +
          BM25_K1 *
            (1 - BM25_B + (BM25_B * length) / Math.max(avgDocLength, 1));
        score += (idf.get(term) ?? 0) * (numerator / denominator);
      }

      return {
        documentId: chunk.documentId,
        documentTitle: chunk.document.title,
        page: chunk.page,
        content: chunk.content,
        score,
      };
    });

    return scored
      .filter((hit) => hit.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}
