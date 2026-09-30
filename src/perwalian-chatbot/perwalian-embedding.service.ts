import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LlmProviderFactory } from './llm/llm-provider.factory';
import type { LlmProvider } from './llm/llm-provider.interface';
import { PerwalianChatSettingsService } from './perwalian-chat-settings.service';

export type QueryVector = { vector: Float32Array; model: string };

// Free-tier Gemini keys allow ~100 embedded texts per minute (each text in
// a batch counts), so the backfill goes a batch at a time with a pause in
// between — it runs in the background, nothing waits on it.
const BACKFILL_BATCH = 90;
const BACKFILL_PAUSE_MS = 65_000;

/** Unit-length copy — reduced-dimension Gemini embeddings aren't normalized,
 * and with unit vectors cosine similarity is a plain dot product. */
export function normalize(values: ArrayLike<number>): Float32Array {
  const vector = Float32Array.from(values);
  let norm = 0;
  for (const value of vector) norm += value * value;
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < vector.length; i++) vector[i] /= norm;
  return vector;
}

export function toBytes(vector: Float32Array): Uint8Array<ArrayBuffer> {
  return new Uint8Array(vector.buffer.slice(0) as ArrayBuffer);
}

export function fromBytes(bytes: Uint8Array): Float32Array {
  return new Float32Array(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  );
}

/**
 * Semantic-search vectors for document chunks and questions. Entirely
 * optional: with AI answers off, no API key, or any provider error, every
 * method quietly does nothing / returns null and search stays keyword-only.
 */
@Injectable()
export class PerwalianEmbeddingService {
  private readonly logger = new Logger(PerwalianEmbeddingService.name);
  private backfill: Promise<void> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: PerwalianChatSettingsService,
    private readonly providerFactory: LlmProviderFactory,
  ) {}

  private async activeProvider(): Promise<{
    provider: LlmProvider;
    apiKey: string;
  } | null> {
    const settings = await this.settingsService.getPublic();
    if (!settings.enabled || !settings.provider) return null;
    const provider = this.providerFactory.get(settings.provider);
    if (!provider) return null;
    const apiKey = await this.settingsService.getDecryptedApiKey();
    return apiKey ? { provider, apiKey } : null;
  }

  /** Embeds every chunk that has no vector from the current model yet
   * (just indexed, or embedded by a model that has since changed), in the
   * background: each batch is saved as it completes, a failure (e.g. a rate
   * limit) just ends this run, and the next trigger picks up where it
   * stopped. Concurrent callers share one run. */
  ensureChunkEmbeddings(): Promise<void> {
    this.backfill ??= this.runBackfill().finally(() => {
      this.backfill = null;
    });
    return this.backfill;
  }

  private async runBackfill(): Promise<void> {
    try {
      for (;;) {
        const active = await this.activeProvider();
        if (!active) return;
        const model = active.provider.embeddingModel;
        const pending = await this.prisma.perwalianDocumentChunk.findMany({
          where: {
            document: { status: 'Ready' },
            OR: [{ embeddingModel: null }, { embeddingModel: { not: model } }],
          },
          select: { id: true, content: true },
          orderBy: [{ documentId: 'asc' }, { chunkIndex: 'asc' }],
          take: BACKFILL_BATCH + 1,
        });
        const batch = pending.slice(0, BACKFILL_BATCH);
        if (batch.length === 0) return;

        const vectors = await active.provider.embedTexts(
          batch.map((chunk) => chunk.content),
          'document',
          active.apiKey,
        );
        await this.prisma.$transaction(
          batch.map((chunk, index) =>
            this.prisma.perwalianDocumentChunk.updateMany({
              // Re-indexing may have replaced the chunk meanwhile.
              where: { id: chunk.id },
              data: {
                embedding: toBytes(normalize(vectors[index])),
                embeddingModel: model,
              },
            }),
          ),
        );
        if (pending.length <= BACKFILL_BATCH) return;
        await new Promise((resolve) => setTimeout(resolve, BACKFILL_PAUSE_MS));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Chunk embedding backfill stopped: ${message}`);
    }
  }

  async embedQuery(query: string): Promise<QueryVector | null> {
    try {
      const active = await this.activeProvider();
      if (!active) return null;
      const [vector] = await active.provider.embedTexts(
        [query],
        'query',
        active.apiKey,
      );
      return {
        vector: normalize(vector),
        model: active.provider.embeddingModel,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Query embedding failed: ${message}`);
      return null;
    }
  }
}
