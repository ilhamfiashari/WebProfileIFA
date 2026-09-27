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

@Injectable()
export class PerwalianChatService {
  private readonly logger = new Logger(PerwalianChatService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly searchService: PerwalianSearchService,
    private readonly settingsService: PerwalianChatSettingsService,
    private readonly providerFactory: LlmProviderFactory,
  ) {}

  async ask(email: string, question: string): Promise<ChatAnswer> {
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

    if (settings.enabled && settings.provider && hits.length > 0) {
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

  private buildSearchAnswer(hits: SearchHit[]): string {
    if (hits.length === 0) {
      return (
        'Maaf, saya belum menemukan informasi yang cocok di dokumen perwalian untuk ' +
        'pertanyaan ini. Coba pakai kata kunci lain, atau tanyakan langsung ke dosen wali.'
      );
    }
    return hits
      .map((hit, index) => {
        const location = hit.page ? ` (hal. ${hit.page})` : '';
        return `[${index + 1}] ${hit.documentTitle}${location}\n"${hit.content}"`;
      })
      .join('\n\n');
  }
}
