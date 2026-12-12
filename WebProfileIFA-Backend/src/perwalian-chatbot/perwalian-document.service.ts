import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { readFileSync, writeFileSync } from 'fs';
import { PrismaService } from '../prisma/prisma.service';
import type { ExtractedChunk } from './document-extractors/text-chunker';
import { extractPdfChunks } from './document-extractors/pdf';
import { extractPptxChunks } from './document-extractors/pptx';
import { extractGoogleDocsChunks } from './document-extractors/google-docs';
import { extractGoogleSheetsChunks } from './document-extractors/google-sheets';
import { extractGoogleSlidesChunks } from './document-extractors/google-slides';
import {
  detectGoogleLinkKind,
  type GoogleLinkKind,
} from './document-extractors/google-fetch';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { PerwalianEmbeddingService } from './perwalian-embedding.service';
import {
  deletePerwalianDocumentFromDisk,
  ensurePerwalianDocumentsUploadDir,
  perwalianDocumentDiskPath,
  SOURCE_TYPE_BY_MIMETYPE,
  type UploadedDocumentExtension,
} from './perwalian-document-storage';

const UPLOADED_SOURCE_TYPES: readonly UploadedDocumentExtension[] = [
  'pdf',
  'pptx',
];

function isUploadedSourceType(
  sourceType: string,
): sourceType is UploadedDocumentExtension {
  return (UPLOADED_SOURCE_TYPES as readonly string[]).includes(sourceType);
}

const DEFAULT_LINK_TITLE: Record<GoogleLinkKind, string> = {
  google_docs: 'Google Docs',
  google_sheets: 'Google Sheets',
  google_slides: 'Google Slides',
};

@Injectable()
export class PerwalianDocumentService {
  private readonly logger = new Logger(PerwalianDocumentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddingService: PerwalianEmbeddingService,
  ) {}

  findAll() {
    return this.prisma.perwalianDocument.findMany({
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      include: { _count: { select: { chunks: true } } },
    });
  }

  async findOne(id: string) {
    const document = await this.prisma.perwalianDocument.findUnique({
      where: { id },
    });
    if (!document) throw new NotFoundException(`Document "${id}" not found`);
    return document;
  }

  async upload(
    file: Express.Multer.File,
    title: string,
    sourceType: UploadedDocumentExtension,
  ) {
    ensurePerwalianDocumentsUploadDir();
    const count = await this.prisma.perwalianDocument.count();
    const document = await this.prisma.perwalianDocument.create({
      data: {
        title: title || file.originalname.replace(/\.(pdf|pptx)$/i, ''),
        originalName: file.originalname || null,
        sourceType,
        order: count,
        status: 'Processing',
      },
    });

    try {
      writeFileSync(
        perwalianDocumentDiskPath(document.id, sourceType),
        file.buffer,
      );
    } catch (error) {
      await this.prisma.perwalianDocument.delete({
        where: { id: document.id },
      });
      throw error;
    }

    await this.indexDocument(document.id);
    return this.findOne(document.id);
  }

  /** Same as upload(), for several files in one request — see the
   * controller for why `title` is only honored when there's exactly one. */
  async uploadMany(files: Express.Multer.File[], title: string) {
    const created: Awaited<ReturnType<typeof this.upload>>[] = [];
    for (const file of files) {
      const sourceType = SOURCE_TYPE_BY_MIMETYPE[file.mimetype];
      if (!sourceType) continue; // controller already validated; defensive only
      created.push(await this.upload(file, title, sourceType));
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

    const count = await this.prisma.perwalianDocument.count();
    const document = await this.prisma.perwalianDocument.create({
      data: {
        title: title || DEFAULT_LINK_TITLE[kind],
        sourceType: kind,
        sourceUrl: url,
        order: count,
        status: 'Processing',
      },
    });

    await this.indexDocument(document.id);
    return this.findOne(document.id);
  }

  async update(id: string, dto: UpdateDocumentDto) {
    await this.findOne(id);
    return this.prisma.perwalianDocument.update({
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
    if (isUploadedSourceType(document.sourceType)) {
      deletePerwalianDocumentFromDisk(id, document.sourceType);
    }
    await this.prisma.perwalianDocument.delete({ where: { id } });
    return { success: true };
  }

  /** Re-runs extraction: from the stored file for pdf/pptx, or by re-fetching
   * the URL for a Google-link source — so "sync" always reflects the
   * document's current content, not what it looked like when first added. */
  async reindex(id: string) {
    await this.findOne(id);
    await this.indexDocument(id);
    return this.findOne(id);
  }

  private async extractChunks(document: {
    id: string;
    sourceType: string;
    sourceUrl: string | null;
  }): Promise<{ chunks: ExtractedChunk[]; pageCount: number | null }> {
    if (document.sourceType === 'pdf') {
      return extractPdfChunks(this.readUploadedFile(document.id, 'pdf'));
    }
    if (document.sourceType === 'pptx') {
      return extractPptxChunks(this.readUploadedFile(document.id, 'pptx'));
    }
    if (!document.sourceUrl) {
      throw new Error('Dokumen tautan ini tidak punya URL tersimpan.');
    }
    if (document.sourceType === 'google_docs')
      return extractGoogleDocsChunks(document.sourceUrl);
    if (document.sourceType === 'google_sheets')
      return extractGoogleSheetsChunks(document.sourceUrl);
    if (document.sourceType === 'google_slides')
      return extractGoogleSlidesChunks(document.sourceUrl);
    throw new Error(`Jenis sumber tidak dikenal: ${document.sourceType}`);
  }

  private readUploadedFile(id: string, ext: UploadedDocumentExtension): Buffer {
    try {
      return readFileSync(perwalianDocumentDiskPath(id, ext));
    } catch {
      throw new Error(`File .${ext} tidak ditemukan di server.`);
    }
  }

  /** Extracts + chunks a document (whatever its source type) and replaces
   * its stored chunks. */
  private async indexDocument(id: string): Promise<void> {
    const document = await this.findOne(id);
    try {
      const { chunks, pageCount } = await this.extractChunks(document);
      await this.prisma.$transaction([
        this.prisma.perwalianDocumentChunk.deleteMany({
          where: { documentId: id },
        }),
        this.prisma.perwalianDocumentChunk.createMany({
          data: chunks.map((chunk) => ({
            documentId: id,
            chunkIndex: chunk.chunkIndex,
            page: chunk.page,
            content: chunk.content,
          })),
        }),
        this.prisma.perwalianDocument.update({
          where: { id },
          data: {
            status: chunks.length > 0 ? 'Ready' : 'Failed',
            errorMessage:
              chunks.length > 0
                ? null
                : 'Tidak ada teks yang bisa diekstrak dari dokumen ini.',
            pageCount,
          },
        }),
      ]);
      // Semantic search for the new chunks, ready before the first question
      // needs it. Never awaited: indexing is done whether or not this works.
      void this.embeddingService.ensureChunkEmbeddings();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Indexing failed for Perwalian document ${id}: ${message}`,
      );
      await this.prisma.perwalianDocument.update({
        where: { id },
        data: { status: 'Failed', errorMessage: message.slice(0, 500) },
      });
    }
  }
}
