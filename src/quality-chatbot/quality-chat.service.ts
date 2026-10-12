import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QualityChatSettingsService } from './quality-chat-settings.service';
import {
  type LlmProvider,
  type PublishedFilter,
  QualityIndexService,
  type RetrievedChunk,
} from './quality-index.service';

export type ChatSource = { documentId: string; title: string };
export type ChatAnswer = {
  answer: string;
  mode: 'search' | 'llm';
  sources: ChatSource[];
};

const TOP_K = 5;
const SEARCH_ANSWER_MAX_EXCERPTS = 2;
const SEARCH_ANSWER_SNIPPET_CHARS = 600;

const NOT_CONFIGURED_MESSAGE =
  'Chatbot ini belum dikonfigurasi — atur API key Gemini di tab Pengaturan terlebih dahulu.';

@Injectable()
export class QualityChatService {
  private readonly logger = new Logger(QualityChatService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: QualityChatSettingsService,
    private readonly indexService: QualityIndexService,
  ) {}

  async ask(
    question: string,
    preferredMode: 'llm' | 'search' | undefined,
    adminUsername: string,
  ): Promise<ChatAnswer> {
    const settings = await this.settingsService.getPublic();
    const apiKey = await this.settingsService.getDecryptedApiKey();

    // Both modes retrieve via Gemini embeddings, so there's genuinely
    // nothing this chatbot can do without a key — not just Mode 2.
    if (!apiKey) {
      await this.log(
        adminUsername,
        question,
        NOT_CONFIGURED_MESSAGE,
        'search',
        [],
      );
      return { answer: NOT_CONFIGURED_MESSAGE, mode: 'search', sources: [] };
    }

    const publishedFilter: PublishedFilter = async (documentIds) => {
      const rows = await this.prisma.qualityDocument.findMany({
        where: { id: { in: documentIds }, published: true },
        select: { id: true },
      });
      return new Set(rows.map((row) => row.id));
    };

    const chunks = await this.indexService.retrieve(
      question,
      apiKey,
      TOP_K,
      publishedFilter,
    );
    let answer = this.buildSearchAnswer(chunks);
    let sources = this.toSources(chunks);
    let mode: 'search' | 'llm' = 'search';

    // A caller who explicitly asked for the citation-only view skips the
    // LLM call entirely; otherwise try it whenever AI mode is on and there
    // was something to answer from. Retrieval always embeds via Gemini
    // (`apiKey`), but generation uses whichever provider is configured —
    // Groq needs its own key, and silently falls back to Mode 1 (same as a
    // missing Gemini key would) if that key isn't set yet.
    const provider: LlmProvider =
      settings.provider === 'groq' ? 'groq' : 'gemini';
    const llmApiKey =
      provider === 'groq'
        ? await this.settingsService.getDecryptedGroqApiKey()
        : apiKey;

    if (
      preferredMode !== 'search' &&
      settings.enabled &&
      chunks.length > 0 &&
      llmApiKey
    ) {
      try {
        const result = await this.indexService.query(question, {
          embedApiKey: apiKey,
          provider,
          llmApiKey,
          model: settings.model,
          systemPrompt: settings.systemPrompt,
          topK: TOP_K,
          temperature: settings.temperature,
          topP: settings.topP,
          maxOutputTokens: settings.maxOutputTokens,
          publishedFilter,
        });
        if (result.answer) {
          answer = result.answer;
          sources =
            result.sources.length > 0
              ? this.toSources(result.sources)
              : sources;
          mode = 'llm';
        }
      } catch (error) {
        // Never surface the failure — the Mode 1 answer computed above is
        // used instead.
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `LLM answer failed, falling back to search: ${message}`,
        );
      }
    }

    await this.log(adminUsername, question, answer, mode, sources);
    return { answer, mode, sources };
  }

  listLogs(take = 50) {
    return this.prisma.qualityChatLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(take, 1), 200),
    });
  }

  async stats() {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const [totalQuestions, questionsToday] = await Promise.all([
      this.prisma.qualityChatLog.count(),
      this.prisma.qualityChatLog.count({
        where: { createdAt: { gte: startOfDay } },
      }),
    ]);
    return { totalQuestions, questionsToday };
  }

  private async log(
    adminUsername: string,
    question: string,
    answer: string,
    mode: 'search' | 'llm',
    sources: ChatSource[],
  ): Promise<void> {
    await this.prisma.qualityChatLog.create({
      data: {
        adminUsername,
        question,
        answer,
        mode,
        sourcesJson: JSON.stringify(sources),
      },
    });
  }

  private toSources(chunks: RetrievedChunk[]): ChatSource[] {
    const seen = new Set<string>();
    const sources: ChatSource[] = [];
    for (const chunk of chunks) {
      if (!chunk.documentId || seen.has(chunk.documentId)) continue;
      seen.add(chunk.documentId);
      sources.push({ documentId: chunk.documentId, title: chunk.title });
    }
    return sources;
  }

  /** Mode 1 (no LLM): the best passages themselves, as Markdown quote
   * blocks — `sources` alongside this still names every retrieved
   * document, this just keeps the inline dump from becoming a wall of
   * text. */
  private buildSearchAnswer(chunks: RetrievedChunk[]): string {
    if (chunks.length === 0) {
      return (
        'Maaf, saya belum menemukan informasi yang cocok di dokumen penjaminan mutu untuk ' +
        'pertanyaan ini. Coba pakai kata kunci lain.'
      );
    }
    const excerpts = chunks
      .slice(0, SEARCH_ANSWER_MAX_EXCERPTS)
      .map((chunk) => {
        const label = `**Sumber: ${chunk.title}**`;
        const snippet =
          chunk.content.length > SEARCH_ANSWER_SNIPPET_CHARS
            ? `${chunk.content.slice(0, SEARCH_ANSWER_SNIPPET_CHARS).replace(/\s+\S*$/, '')}…`
            : chunk.content;
        const quoted = snippet
          .split('\n')
          .map((line) => (line === '' ? '>' : `> ${line}`))
          .join('\n');
        return `${label}\n\n${quoted}`;
      });
    return [
      'Berikut bagian dokumen penjaminan mutu yang paling relevan dengan pertanyaanmu:',
      ...excerpts,
    ].join('\n\n');
  }
}
