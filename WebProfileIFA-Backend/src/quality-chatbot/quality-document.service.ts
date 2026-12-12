import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { readFileSync, writeFileSync } from 'fs';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { QualityChatSettingsService } from './quality-chat-settings.service';
import {
  QualityIndexService,
  type QualitySourceType,
} from './quality-index.service';
import { defaultLinkTitle, detectGoogleLinkKind } from './google-fetch';
import {
  deleteQualityDocumentFromDisk,
  ensureQualityDocumentsUploadDir,
  qualityDocumentDiskPath,
  resolveUploadedExtension,
  type UploadedDocumentExtension,
} from './quality-document-storage';

const UPLOADED_SOURCE_TYPES: readonly UploadedDocumentExtension[] = [
  'pdf',
  'docx',
  'xlsx',
  'md',
];

function isUploadedSourceType(
  sourceType: string,
): sourceType is UploadedDocumentExtension {
  return (UPLOADED_SOURCE_TYPES as readonly string[]).includes(sourceType);
}

@Injectable()
export class QualityDocumentService {
  private readonly logger = new Logger(QualityDocumentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: QualityChatSettingsService,
    private readonly indexService: QualityIndexService,
  ) {}

  findAll() {
    return this.prisma.qualityDocument.findMany({
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async findOne(id: string) {
    const document = await this.prisma.qualityDocument.findUnique({
      where: { id },
    });
    if (!document) throw new NotFoundException(`Document "${id}" not found`);
    return document;
  }

  /** Indexing embeds text via Gemini, so there's nothing to index without a
   * configured API key — checked up front with a clear message rather than
   * failing deep inside the LlamaIndex pipeline. */
  private async requireApiKey(): Promise<string> {
    const apiKey = await this.settingsService.getDecryptedApiKey();
    if (!apiKey) {
      throw new BadRequestException(
        'Atur API key Gemini di tab Pengaturan terlebih dahulu sebelum menambah dokumen.',
      );
    }
    return apiKey;
  }

  async upload(
    file: Express.Multer.File,
    title: string,
    sourceType: UploadedDocumentExtension,
    apiKey: string,
  ) {
    ensureQualityDocumentsUploadDir();
    const count = await this.prisma.qualityDocument.count();
    const document = await this.prisma.qualityDocument.create({
      data: {
        title:
          title ||
          file.originalname.replace(/\.(pdf|docx|xlsx|md|markdown)$/i, ''),
        originalName: file.originalname || null,
        sourceType,
        order: count,
        status: 'Processing',
      },
    });

    try {
      writeFileSync(
        qualityDocumentDiskPath(document.id, sourceType),
        file.buffer,
      );
    } catch (error) {
      await this.prisma.qualityDocument.delete({ where: { id: document.id } });
      throw error;
    }

    await this.indexDocument(document.id, apiKey);
    return this.findOne(document.id);
  }

  /** Same as upload(), for several files in one request — `title` only
   * applies when exactly one file is uploaded. */
  async uploadMany(files: Express.Multer.File[], title: string) {
    const apiKey = await this.requireApiKey();
    const created: Awaited<ReturnType<typeof this.upload>>[] = [];
    for (const file of files) {
      const sourceType = resolveUploadedExtension(file);
      if (!sourceType) continue; // controller already validated; defensive only
      created.push(await this.upload(file, title, sourceType, apiKey));
    }
    return created;
  }

  async addLink(url: string, title: string) {
    const kind = detectGoogleLinkKind(url);
    if (!kind) {
      throw new BadRequestException(
        'Link harus berupa Google Docs, Google Sheets, atau Google Slides.',
      );
    }
    const apiKey = await this.requireApiKey();

    const count = await this.prisma.qualityDocument.count();
    const document = await this.prisma.qualityDocument.create({
      data: {
        title: title || defaultLinkTitle(kind),
        sourceType: kind,
        sourceUrl: url,
        order: count,
        status: 'Processing',
      },
    });

    await this.indexDocument(document.id, apiKey);
    return this.findOne(document.id);
  }

  async update(id: string, dto: UpdateDocumentDto) {
    await this.findOne(id);
    return this.prisma.qualityDocument.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.published !== undefined ? { published: dto.published } : {}),
        ...(dto.order !== undefined ? { order: dto.order } : {}),
      },
    });
  }

  async remove(id: string) {
    const document = await this.findOne(id);
    const apiKey = await this.settingsService.getDecryptedApiKey();
    // Only call deleteRefDoc() when there's actually something to remove —
    // a document that was never indexed (upload failed before any text was
    // embedded, chunkCount still 0) was never inserted into the LlamaIndex
    // store at all. Skipping it here isn't just an optimization: calling
    // deleteRefDoc() on a ref id that was never written crashes with a
    // TypeError inside @llamaindex/core's SimpleKVStore.delete() (it does
    // `key in this.data[collection]` without checking the collection was
    // ever initialized — unlike its own get(), which does guard that).
    if (apiKey && document.chunkCount > 0) {
      await this.indexService.removeDocument(id, apiKey);
    }
    if (isUploadedSourceType(document.sourceType)) {
      deleteQualityDocumentFromDisk(id, document.sourceType);
    }
    await this.prisma.qualityDocument.delete({ where: { id } });
    return { success: true };
  }

  /** Re-runs extraction: from the stored file for pdf/docx/xlsx, or by
   * re-fetching the URL for a Google-link source — so "sync" always
   * reflects current content, not what it looked like when first added. */
  async reindex(id: string) {
    await this.findOne(id);
    const apiKey = await this.requireApiKey();
    await this.indexDocument(id, apiKey);
    return this.findOne(id);
  }

  private readUploadedFile(id: string, ext: UploadedDocumentExtension): Buffer {
    try {
      return readFileSync(qualityDocumentDiskPath(id, ext));
    } catch {
      throw new Error(`File .${ext} tidak ditemukan di server.`);
    }
  }

  /** Extracts + indexes a document (whatever its source type), replacing
   * anything previously indexed under the same id. */
  private async indexDocument(id: string, apiKey: string): Promise<void> {
    const document = await this.findOne(id);
    try {
      // A reindex must remove the stale nodes first — insert() alone would
      // duplicate them under the same ref id.
      if (document.chunkCount > 0) {
        await this.indexService.removeDocument(id, apiKey);
      }
      const fileBuffer = isUploadedSourceType(document.sourceType)
        ? this.readUploadedFile(id, document.sourceType)
        : null;
      const { chunkCount, pageCount } = await this.indexService.indexDocument(
        {
          id: document.id,
          title: document.title,
          sourceType: document.sourceType as QualitySourceType,
          sourceUrl: document.sourceUrl,
        },
        fileBuffer,
        apiKey,
      );
      await this.prisma.qualityDocument.update({
        where: { id },
        data: { status: 'Ready', errorMessage: null, pageCount, chunkCount },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Indexing failed for quality document ${id}: ${message}`,
      );
      await this.prisma.qualityDocument.update({
        where: { id },
        data: { status: 'Failed', errorMessage: message.slice(0, 500) },
      });
    }
  }
}
