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
import { StudentSelfService } from '../user-account/service-identity';
import {
  CurrentServiceUser,
  type ServiceUser,
} from '../user-account/user-service.guard';
import { assertMatchingSignature } from '../common/upload-safety';
import { AddDocumentLinkDto } from './dto/add-document-link.dto';
import { AskQuestionDto } from './dto/ask-question.dto';
import { UpdateChatSettingsDto } from './dto/update-chat-settings.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import {
  MIMETYPE_BY_UPLOADED_EXTENSION,
  perwalianDocumentDiskPath,
  SOURCE_TYPE_BY_MIMETYPE,
  type UploadedDocumentExtension,
} from './perwalian-document-storage';
import { PerwalianChatService } from './perwalian-chat.service';
import { PerwalianChatSettingsService } from './perwalian-chat-settings.service';
import { PerwalianDocumentService } from './perwalian-document.service';

// Per file — chat context chunks are short excerpts, not whole-book scans,
// so there's no need for the course-material-sized (15MB) ceiling.
const MAX_DOCUMENT_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES_PER_UPLOAD = 10;

@Controller('perwalian-chatbot')
export class PerwalianChatbotController {
  constructor(
    private readonly documents: PerwalianDocumentService,
    private readonly settings: PerwalianChatSettingsService,
    private readonly chat: PerwalianChatService,
  ) {}

  // ---- Student-facing ----------------------------------------------------

  // A question can take a few seconds (search + LLM call), so this gets its
  // own generous-but-real limit rather than the default global throttle.
  // The verified identity is read from the guard's own token, not from
  // dto.email: that field only gets overwritten by ServiceIdentityInterceptor
  // when the request body already carries an "email" key, so trusting it
  // directly would 500 on any caller that omits it instead of failing safe.
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @StudentSelfService()
  @Post('ask')
  ask(@Body() dto: AskQuestionDto, @CurrentServiceUser() user: ServiceUser) {
    return this.chat.ask(user.email, dto.question, dto.preferredMode);
  }

  // Lets the chat composer show/hide its AI-vs-search-only toggle — a
  // student is never told an internal reason, just whether the choice
  // exists right now (admin has AI mode on and a key configured).
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('mode')
  async getMode() {
    const settings = await this.settings.getPublic();
    return { aiAvailable: settings.enabled && settings.hasApiKey };
  }

  // ---- Admin ---------------------------------------------------------------

  @UseGuards(JwtAuthGuard)
  @Get('documents')
  listDocuments() {
    return this.documents.findAll();
  }

  // Accepts several files in one request. `title` (if sent) only applies
  // when exactly one file is uploaded — with several, each document keeps
  // its own filename-derived title, since one shared title for a batch
  // would be ambiguous.
  @UseGuards(JwtAuthGuard)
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
      if (!SOURCE_TYPE_BY_MIMETYPE[file.mimetype]) {
        throw new BadRequestException('Only PDF or PPTX files are accepted');
      }
      assertMatchingSignature(
        file,
        'File content does not match its declared type',
      );
    }
    const sharedTitle =
      files.length === 1 && typeof title === 'string' ? title.trim() : '';
    return this.documents.uploadMany(files, sharedTitle);
  }

  @UseGuards(JwtAuthGuard)
  @Post('documents/link')
  addDocumentLink(@Body() dto: AddDocumentLinkDto) {
    return this.documents.addLink(dto.url, dto.title?.trim() || '');
  }

  @UseGuards(JwtAuthGuard)
  @Patch('documents/:id')
  updateDocument(@Param('id') id: string, @Body() dto: UpdateDocumentDto) {
    return this.documents.update(id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('documents/:id')
  removeDocument(@Param('id') id: string) {
    return this.documents.remove(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('documents/:id/reindex')
  reindexDocument(@Param('id') id: string) {
    return this.documents.reindex(id);
  }

  // Streams the uploaded file's own bytes for the admin preview modal (PDF)
  // or download (PPTX) — never for a Google-link source, which has nothing
  // on disk to stream.
  @UseGuards(JwtAuthGuard)
  @Get('documents/:id/file')
  async getDocumentFile(@Param('id') id: string, @Res() res: Response) {
    const document = await this.documents.findOne(id);
    const ext = document.sourceType as UploadedDocumentExtension;
    if (!MIMETYPE_BY_UPLOADED_EXTENSION[ext]) {
      throw new BadRequestException(
        'This document has no uploaded file to serve.',
      );
    }
    const path = perwalianDocumentDiskPath(id, ext);
    if (!existsSync(path)) {
      throw new NotFoundException('File not found on server');
    }
    const safeName =
      document.title.replace(/[^a-zA-Z0-9 _.-]/g, '').trim() || 'document';
    // PDFs render inline for the preview modal; anything else downloads —
    // browsers don't render PPTX, and forcing a download is more useful
    // than an opaque inline-view failure.
    const disposition = ext === 'pdf' ? 'inline' : 'attachment';
    res.set({
      'Content-Type': MIMETYPE_BY_UPLOADED_EXTENSION[ext],
      'Content-Disposition': `${disposition}; filename="${safeName}.${ext}"`,
      'Cache-Control': 'private, no-store',
    });
    createReadStream(path).pipe(res);
  }

  @UseGuards(JwtAuthGuard)
  @Get('settings')
  getSettings() {
    return this.settings.getPublic();
  }

  @UseGuards(JwtAuthGuard)
  @Put('settings')
  updateSettings(@Body() dto: UpdateChatSettingsDto) {
    return this.settings.update(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('logs')
  listLogs(@Query('take') take?: string) {
    return this.chat.listLogs(take ? Number(take) : undefined);
  }

  @UseGuards(JwtAuthGuard)
  @Get('stats')
  stats() {
    return this.chat.stats();
  }
}
