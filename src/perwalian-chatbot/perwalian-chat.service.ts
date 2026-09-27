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
import { PerwalianSearchService, SearchHit } from './perwalian-search.service';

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

const SEARCH_TOP_K = 5;
// Only the top few excerpts are shown inline in a Mode 1 answer — the
// `sources` list returned alongside it still names every hit in SEARCH_TOP_K,
// this just keeps the citation dump itself from becoming a wall of text.
const SEARCH_ANSWER_MAX_EXCERPTS = 3;
const SEARCH_ANSWER_SNIPPET_CHARS = 320;

@Injectable()
export class PerwalianChatService {
  private readonly logger = new Logger(PerwalianChatService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly searchService: PerwalianSearchService,
    private readonly settingsService: PerwalianChatSettingsService,
    private readonly providerFactory: LlmProviderFactory,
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

    const hits = await this.searchService.search(question, SEARCH_TOP_K);
    const sources = this.toSources(hits);

    let answer = this.buildSearchAnswer(hits);
    let mode: 'search' | 'llm' = 'search';

    // A student who explicitly asked for the search-only citation view
    // skips the LLM call entirely — never a way to force AI mode on, only
    // ever a way to opt out of it for this one question.
    if (
      preferredMode !== 'search' &&
      settings.enabled &&
      settings.provider &&
      hits.length > 0
    ) {
      const provider = this.providerFactory.get(settings.provider);
      const apiKey = await this.settingsService.getDecryptedApiKey();
      if (provider && apiKey) {
        try {
          answer = await provider.generateAnswer({
            question,
            contextChunks: hits.map((hit) => ({
              label: hit.documentTitle,
              page: hit.page,
              content: hit.content,
            })),
            systemPrompt: settings.systemPrompt,
            model: settings.model,
            apiKey,
          });
          mode = 'llm';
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

  private toSources(hits: SearchHit[]): ChatSource[] {
    const seen = new Set<string>();
    const sources: ChatSource[] = [];
    for (const hit of hits) {
      const key = `${hit.documentId}:${hit.page ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      sources.push({
        documentId: hit.documentId,
        title: hit.documentTitle,
        page: hit.page,
      });
    }
    return sources;
  }

  /** A chunk built by the Google Sheets extractor (or any other source that
   * already emits a real Markdown table) starts with a `| ... |` header row
   * immediately followed by a `| --- | ... |` separator — optionally after
   * one leading "Sheet: X" label line. Detected so that content is shown as
   * an actual table instead of being blockquoted/truncated, either of which
   * would break the `| --- |` syntax remark-gfm needs to render it. */
  private tableHeaderStart(content: string): number {
    const lines = content.split('\n');
    for (let i = 0; i < Math.min(lines.length - 1, 2); i++) {
      const header = lines[i].trim();
      const separator = lines[i + 1].trim();
      if (
        /^\|.+\|$/.test(header) &&
        /^\|(\s*:?-{3,}:?\s*\|)+$/.test(separator)
      ) {
        return i;
      }
    }
    return -1;
  }

  private buildSearchAnswer(hits: SearchHit[]): string {
    if (hits.length === 0) {
      return (
        'Maaf, saya belum menemukan informasi yang cocok di dokumen perwalian untuk ' +
        'pertanyaan ini. Coba pakai kata kunci lain, atau tanyakan langsung ke dosen wali.'
      );
    }
    // Markdown, not plain text: the frontend renders this through
    // react-markdown, so a bold source label + blockquote reads as a real
    // citation instead of a single quoted line — important once `hit.content`
    // spans several lines (e.g. a spreadsheet-sourced chunk). Only the top
    // few excerpts are shown inline so the citation dump stays readable;
    // `toSources()` (called separately, on the full hit list) still names
    // every match underneath.
    return hits
      .slice(0, SEARCH_ANSWER_MAX_EXCERPTS)
      .map((hit, index) => {
        const location = hit.page ? ` (hal. ${hit.page})` : '';
        const label = `**[${index + 1}] ${hit.documentTitle}${location}**`;
        const tableStart = this.tableHeaderStart(hit.content);
        if (tableStart >= 0) {
          // Keep the table whole and unquoted — a real table, not a
          // truncated citation, so it renders as one.
          return `${label}\n${hit.content}`;
        }
        const snippet =
          hit.content.length > SEARCH_ANSWER_SNIPPET_CHARS
            ? `${hit.content
                .slice(0, SEARCH_ANSWER_SNIPPET_CHARS)
                .replace(/\s+\S*$/, '')}…`
            : hit.content;
        const quoted = snippet
          .split('\n')
          .map((line) => `> ${line}`)
          .join('\n');
        return `${label}\n${quoted}`;
      })
      .join('\n\n');
  }
}
