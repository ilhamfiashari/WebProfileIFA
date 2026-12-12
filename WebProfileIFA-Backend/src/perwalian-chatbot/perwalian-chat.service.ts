import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizePerwalianEmail } from '../perwalian/perwalian.service';
import { LlmProviderFactory } from './llm/llm-provider.factory';
import { PerwalianChatSettingsService } from './perwalian-chat-settings.service';
import { PerwalianEmbeddingService } from './perwalian-embedding.service';
import { tableSeparatorIndex } from './document-extractors/table-chunker';
import {
  ContextBlock,
  PerwalianSearchService,
} from './perwalian-search.service';
import { formatProse } from './document-extractors/prose-format';

export type ChatSource = {
  documentId: string;
  title: string;
  page: number | null;
};
export type ChatAnswer = {
  answer: string;
  mode: 'search' | 'llm';
  sources: ChatSource[];
};

// Only the top couple of passages are shown inline in a Mode 1 answer — the
// `sources` list returned alongside it still names every one, this just
// keeps the citation dump itself from becoming a wall of text.
const SEARCH_ANSWER_MAX_EXCERPTS = 2;
const SEARCH_ANSWER_SNIPPET_CHARS = 600;

/** Enforces the parts of ANSWER_RULES a model occasionally ignores: no
 * wrapping ```markdown fence (it would render the whole answer as code) and
 * no bold inside table cells (a table of bold text reads as noise). */
export function tidyAnswer(answer: string): string {
  const fenced = /^```(?:markdown|md)?\n([\s\S]*)\n```$/.exec(answer.trim());
  return (fenced ? fenced[1] : answer)
    .split('\n')
    .map((line) =>
      line.trimStart().startsWith('|') ? line.replace(/\*\*/g, '') : line,
    )
    .join('\n')
    .trim();
}

/** Narrows the source list to what an AI answer actually cites on its
 * "Sumber: <judul>, hal. 12, 15" lines — the model is given several pages of
 * background, and listing all of them under an answer drawn from one page
 * would point students at pages that don't say what the answer says. Falls
 * back to every source when the answer cites nothing recognisable. */
export function citedSources(
  answer: string,
  sources: ChatSource[],
): ChatSource[] {
  const citations = answer
    .toLowerCase()
    .split('\n')
    .filter((line) => /sumber\s*:/.test(line))
    .map((line) => ({
      line,
      pages: new Set(
        [...line.matchAll(/hal(?:aman|\.)?\s*([\d\s,–-]+(?:dan\s*\d+)?)/g)]
          .flatMap((match) => match[1].match(/\d+/g) ?? [])
          .map(Number),
      ),
    }));
  const cited = sources.filter((source) =>
    citations.some(
      ({ line, pages }) =>
        line.includes(source.title.toLowerCase()) &&
        (source.page === null || pages.has(source.page)),
    ),
  );
  return cited.length > 0 ? cited : sources;
}

@Injectable()
export class PerwalianChatService {
  private readonly logger = new Logger(PerwalianChatService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly searchService: PerwalianSearchService,
    private readonly settingsService: PerwalianChatSettingsService,
    private readonly providerFactory: LlmProviderFactory,
    private readonly embeddingService: PerwalianEmbeddingService,
  ) {}

  async ask(
    email: string,
    question: string,
    preferredMode?: 'llm' | 'search',
  ): Promise<ChatAnswer> {
    const normalized = normalizePerwalianEmail(email);
    const student = await this.prisma.perwalianStudent.findUnique({
      where: { email: normalized },
    });
    if (!student) {
      throw new ForbiddenException(
        'Kamu belum terdaftar sebagai mahasiswa wali.',
      );
    }

    const settings = await this.settingsService.getPublic();
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const askedToday = await this.prisma.perwalianChatLog.count({
      where: { studentEmail: normalized, createdAt: { gte: startOfDay } },
    });
    if (askedToday >= settings.dailyQuestionLimit) {
      throw new BadRequestException(
        `Kamu sudah mencapai batas ${settings.dailyQuestionLimit} pertanyaan hari ini. Coba lagi besok.`,
      );
    }

    // Catch up on any chunk still missing a vector (never awaited — until
    // it's embedded, keyword search still finds it).
    void this.embeddingService.ensureChunkEmbeddings();
    const queryVector = await this.embeddingService.embedQuery(question);
    const { contexts } = await this.searchService.retrieve(
      question,
      queryVector,
    );
    let sources = this.toSources(contexts);

    let answer = this.buildSearchAnswer(contexts);
    let mode: 'search' | 'llm' = 'search';

    // A student who explicitly asked for the search-only citation view
    // skips the LLM call entirely — never a way to force AI mode on, only
    // ever a way to opt out of it for this one question.
    if (
      preferredMode !== 'search' &&
      settings.enabled &&
      settings.provider &&
      contexts.length > 0
    ) {
      const provider = this.providerFactory.get(settings.provider);
      const apiKey = await this.settingsService.getDecryptedApiKey();
      if (provider && apiKey) {
        try {
          answer = tidyAnswer(
            await provider.generateAnswer({
              question,
              contextChunks: contexts.map((context) => ({
                label: context.documentTitle,
                page: context.page,
                content: context.content,
              })),
              systemPrompt: settings.systemPrompt,
              model: settings.model,
              apiKey,
            }),
          );
          mode = 'llm';
          sources = citedSources(answer, sources);
        } catch (error) {
          // Never surface the failure to the student — Mode 1's answer,
          // already computed above, is used instead.
          const message =
            error instanceof Error ? error.message : String(error);
          this.logger.warn(
            `LLM answer failed, falling back to search: ${message}`,
          );
        }
      }
    }

    await this.prisma.perwalianChatLog.create({
      data: {
        studentEmail: normalized,
        question,
        answer,
        mode,
        sourcesJson: JSON.stringify(sources),
      },
    });

    return { answer, mode, sources };
  }

  listLogs(take = 50) {
    return this.prisma.perwalianChatLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(take, 1), 200),
    });
  }

  async stats() {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const [totalQuestions, questionsToday, uniqueStudentRows] =
      await Promise.all([
        this.prisma.perwalianChatLog.count(),
        this.prisma.perwalianChatLog.count({
          where: { createdAt: { gte: startOfDay } },
        }),
        this.prisma.perwalianChatLog.findMany({
          distinct: ['studentEmail'],
          select: { studentEmail: true },
        }),
      ]);
    return {
      totalQuestions,
      questionsToday,
      uniqueStudents: uniqueStudentRows.length,
    };
  }

  private toSources(contexts: ContextBlock[]): ChatSource[] {
    const seen = new Set<string>();
    const sources: ChatSource[] = [];
    for (const context of contexts) {
      const key = `${context.documentId}:${context.page ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      sources.push({
        documentId: context.documentId,
        title: context.documentTitle,
        page: context.page,
      });
    }
    return sources;
  }

  /** Mode 1 (no LLM): the best passages themselves, as Markdown the chat
   * renders — tables whole (a truncated course list is worse than none),
   * prose as a trimmed quote. */
  private buildSearchAnswer(contexts: ContextBlock[]): string {
    if (contexts.length === 0) {
      return (
        'Maaf, saya belum menemukan informasi yang cocok di dokumen perwalian untuk ' +
        'pertanyaan ini. Coba pakai kata kunci lain, atau tanyakan langsung ke dosen wali.'
      );
    }
    const excerpts = contexts
      .slice(0, SEARCH_ANSWER_MAX_EXCERPTS)
      .map((context) => {
        const location = context.page ? `, hal. ${context.page}` : '';
        const label = `**Sumber: ${context.documentTitle}${location}**`;
        return `${label}\n\n${this.formatExcerpt(context.content)}`;
      });
    return [
      'Berikut bagian dokumen perwalian yang paling relevan dengan pertanyaanmu:',
      ...excerpts,
    ].join('\n\n');
  }

  private formatExcerpt(content: string): string {
    return content
      .split(/\n{2,}/)
      .map((piece) => {
        if (tableSeparatorIndex(piece) >= 0) {
          // A title line above the table reads as a caption.
          const lines = piece.split('\n');
          const separator = tableSeparatorIndex(piece);
          const title = lines.slice(0, separator - 1);
          const table = lines.slice(separator - 1).join('\n');
          return title.length ? `*${title.join(' ')}*\n\n${table}` : table;
        }
        const snippet =
          piece.length > SEARCH_ANSWER_SNIPPET_CHARS
            ? `${piece.slice(0, SEARCH_ANSWER_SNIPPET_CHARS).replace(/\s+\S*$/, '')}…`
            : piece;
        return formatProse(snippet)
          .split('\n')
          .map((line) => (line === '' ? '>' : `> ${line}`))
          .join('\n');
      })
      .join('\n\n');
  }
}
