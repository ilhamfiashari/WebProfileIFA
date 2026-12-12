import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { existsSync, createReadStream } from 'fs';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  assertMatchingSignature,
  assertPlainTextContent,
} from '../common/upload-safety';
import { AddDocumentLinkDto } from './dto/add-document-link.dto';
import { AskQuestionDto } from './dto/ask-question.dto';
import { UpdateChatSettingsDto } from './dto/update-chat-settings.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import {
  MIMETYPE_BY_UPLOADED_EXTENSION,
  qualityDocumentDiskPath,
  resolveUploadedExtension,
  type UploadedDocumentExtension,
} from './quality-document-storage';
import { QualityChatService } from './quality-chat.service';
import { QualityChatSettingsService } from './quality-chat-settings.service';
import { QualityDocumentService } from './quality-document.service';

// Chat context chunks are short excerpts, not whole-book scans — same
// per-file ceiling as Perwalian's chatbot documents.
const MAX_DOCUMENT_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES_PER_UPLOAD = 10;

@Controller('quality-chatbot')
@UseGuards(JwtAuthGuard)
export class QualityChatbotController {
  constructor(
    private readonly documents: QualityDocumentService,
    private readonly settings: QualityChatSettingsService,
    private readonly chat: QualityChatService,
  ) {}

  // Admin-only feature end to end — no student-facing surface exists here,
  // unlike Perwalian.

  @Get('documents')
  listDocuments() {
    return this.documents.findAll();
  }

  // Accepts several files in one request. `title` (if sent) only applies
  // when exactly one file is uploaded.
  @Post('documents')
  @UseInterceptors(
    FilesInterceptor('files', MAX_FILES_PER_UPLOAD, {
      limits: { fileSize: MAX_DOCUMENT_FILE_BYTES },
    }),
  )
  async uploadDocuments(
    @UploadedFiles() files: Express.Multer.File[] | undefined,
    @Body('title') title?: unknown,
  ) {
    if (!Array.isArray(files) || files.length === 0) {
      throw new BadRequestException('No file uploaded');
    }
    for (const file of files) {
      const ext = resolveUploadedExtension(file);
      if (!ext) {
        throw new BadRequestException(
          'Only PDF, Word, Excel, or Markdown files are accepted',
        );
      }
      if (ext === 'md') {
        // No magic number for plain text — content-sniffed instead of
        // mimetype-matched, same reasoning as xlsx's assertXlsxArchive.
        assertPlainTextContent(
          file,
          'File Markdown harus berupa teks biasa (UTF-8).',
        );
      } else {
        assertMatchingSignature(
          file,
          'File content does not match its declared type',
        );
      }
    }
    const sharedTitle =
      files.length === 1 && typeof title === 'string' ? title.trim() : '';
    return this.documents.uploadMany(files, sharedTitle);
  }

  @Post('documents/link')
  addDocumentLink(@Body() dto: AddDocumentLinkDto) {
    return this.documents.addLink(dto.url, dto.title?.trim() || '');
  }

  @Patch('documents/:id')
  updateDocument(@Param('id') id: string, @Body() dto: UpdateDocumentDto) {
    return this.documents.update(id, dto);
  }

  @Delete('documents/:id')
  removeDocument(@Param('id') id: string) {
    return this.documents.remove(id);
  }

  @Post('documents/:id/reindex')
  reindexDocument(@Param('id') id: string) {
    return this.documents.reindex(id);
  }

  // Streams the uploaded file's own bytes for the admin preview modal (PDF)
  // or download (docx/xlsx) — never for a Google-link source, which has
  // nothing on disk to stream.
  @Get('documents/:id/file')
  async getDocumentFile(@Param('id') id: string, @Res() res: Response) {
    const document = await this.documents.findOne(id);
    const ext = document.sourceType as UploadedDocumentExtension;
    if (!MIMETYPE_BY_UPLOADED_EXTENSION[ext]) {
      throw new BadRequestException(
        'This document has no uploaded file to serve.',
      );
    }
    const path = qualityDocumentDiskPath(id, ext);
    if (!existsSync(path)) {
      throw new NotFoundException('File not found on server');
    }
    const safeName =
      document.title.replace(/[^a-zA-Z0-9 _.-]/g, '').trim() || 'document';
    const disposition = ext === 'pdf' ? 'inline' : 'attachment';
    res.set({
      'Content-Type': MIMETYPE_BY_UPLOADED_EXTENSION[ext],
      'Content-Disposition': `${disposition}; filename="${safeName}.${ext}"`,
      'Cache-Control': 'private, no-store',
    });
    createReadStream(path).pipe(res);
  }

  @Get('settings')
  getSettings() {
    return this.settings.getPublic();
  }

  @Put('settings')
  updateSettings(@Body() dto: UpdateChatSettingsDto) {
    return this.settings.update(dto);
  }

  // Lighter than Perwalian's student-facing 15/60s — exactly one admin
  // user, so this is purely a cost guard against a double-fired request,
  // not a per-user abuse control.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('ask')
  ask(@Body() dto: AskQuestionDto, @CurrentUser() admin: { username: string }) {
    return this.chat.ask(dto.question, dto.preferredMode, admin.username);
  }

  @Get('logs')
  listLogs(@Query('take') take?: string) {
    return this.chat.listLogs(take ? Number(take) : undefined);
  }

  @Get('stats')
  stats() {
    return this.chat.stats();
  }
}
