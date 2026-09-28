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
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { createReadStream, existsSync } from 'fs';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  assertMatchingSignature,
  contentDispositionHeader,
} from '../common/upload-safety';
import { CreatePerwalianIssueDto } from './dto/create-perwalian-issue.dto';
import { CreatePerwalianRequestDto } from './dto/create-perwalian-request.dto';
import { RejectPerwalianRequestDto } from './dto/reject-perwalian-request.dto';
import { UpdatePerwalianIssueDto } from './dto/update-perwalian-issue.dto';
import {
  extensionForIssueAttachment,
  MAX_ISSUE_ATTACHMENT_BYTES,
  MIMETYPE_BY_ISSUE_EXTENSION,
} from './perwalian-issue-storage';
import { PerwalianIssuesService } from './perwalian-issues.service';
import { PerwalianService } from './perwalian.service';
import { StudentSelfService } from '../user-account/service-identity';
import {
  CurrentServiceUser,
  type ServiceUser,
} from '../user-account/user-service.guard';

@Controller('perwalian')
export class PerwalianController {
  constructor(
    private readonly service: PerwalianService,
    private readonly issues: PerwalianIssuesService,
  ) {}

  // Like the Bimbingan "me" endpoint, the Next.js server verifies the
  // session and forwards its email to this local-only API.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me')
  findMe(@Query('email') email: string) {
    return this.service.findMe(email);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @StudentSelfService()
  @Post('requests')
  submitRequest(@Body() dto: CreatePerwalianRequestDto) {
    return this.service.submitRequest(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('requests')
  listRequests(@Query('status') status?: string) {
    return this.service.listRequests(status);
  }

  @UseGuards(JwtAuthGuard)
  @Post('requests/:id/approve')
  approveRequest(@Param('id') id: string) {
    return this.service.approveRequest(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('requests/:id/reject')
  rejectRequest(
    @Param('id') id: string,
    @Body() dto: RejectPerwalianRequestDto,
  ) {
    return this.service.rejectRequest(id, dto.reason);
  }

  // ---- Kendala kuliah (study issues) --------------------------------------

  // Identity comes from the guard's token, not a multipart field: the
  // identity interceptor only rewrites an "email" key that is present.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @StudentSelfService()
  @Post('issues')
  @UseInterceptors(
    FileInterceptor('attachment', {
      limits: { fileSize: MAX_ISSUE_ATTACHMENT_BYTES },
    }),
  )
  createIssue(
    @Body() dto: CreatePerwalianIssueDto,
    @CurrentServiceUser() user: ServiceUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (file && !extensionForIssueAttachment(file.mimetype)) {
      throw new BadRequestException(
        'Tipe file tidak didukung. Gunakan PNG, JPG, atau PDF.',
      );
    }
    if (file) {
      assertMatchingSignature(
        file,
        'Isi file tidak cocok dengan tipe PNG, JPG, atau PDF.',
      );
    }
    return this.issues.create(user.email, dto, file);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('issues/me')
  listMyIssues(@CurrentServiceUser() user: ServiceUser) {
    return this.issues.findByEmail(user.email);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @StudentSelfService()
  @Get('issues/me/:id/attachment')
  async getMyIssueAttachment(
    @Param('id') id: string,
    @CurrentServiceUser() user: ServiceUser,
    @Res() res: Response,
  ) {
    const issue = await this.issues.findOneForStudent(user.email, id);
    this.streamIssueAttachment(issue, res);
  }

  @UseGuards(JwtAuthGuard)
  @Get('issues')
  listIssues(@Query('status') status?: string) {
    return this.issues.findAll(status);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('issues/:id')
  updateIssue(@Param('id') id: string, @Body() dto: UpdatePerwalianIssueDto) {
    return this.issues.update(id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('issues/:id')
  removeIssue(@Param('id') id: string) {
    return this.issues.remove(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('issues/:id/attachment')
  async getIssueAttachment(@Param('id') id: string, @Res() res: Response) {
    const issue = await this.issues.findOneAny(id);
    this.streamIssueAttachment(issue, res);
  }

  private streamIssueAttachment(
    issue: {
      id: string;
      attachmentExt: string | null;
      attachmentName: string | null;
    },
    res: Response,
  ) {
    const path = this.issues.attachmentFilePath(issue);
    if (!path || !existsSync(path)) {
      throw new NotFoundException('Lampiran tidak ditemukan.');
    }
    const ext = issue.attachmentExt ?? '';
    // Images preview inline; a PDF downloads, per the upload-safety policy
    // for student-supplied documents.
    res.set({
      'Content-Type':
        MIMETYPE_BY_ISSUE_EXTENSION[ext] ?? 'application/octet-stream',
      'Content-Disposition': contentDispositionHeader(
        ext === '.pdf' ? 'attachment' : 'inline',
        issue.attachmentName ?? `lampiran${ext}`,
      ),
      'Cache-Control': 'private, no-store',
    });
    createReadStream(path).pipe(res);
  }
}
