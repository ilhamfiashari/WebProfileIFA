import {
  Body,
  Controller,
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
import { existsSync, createReadStream } from 'fs';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { contentDispositionHeader } from '../common/upload-safety';
import { CreatePlagiarismCheckDto } from './dto/create-plagiarism-check.dto';
import { ReviewPlagiarismCheckDto } from './dto/review-plagiarism-check.dto';
import { plagiarismCheckFilePath } from './plagiarism-check-storage';
import { PlagiarismChecksService } from './plagiarism-checks.service';
import { StudentSelfService } from '../user-account/service-identity';

const MAX_BAP_BYTES = 1024 * 1024;

@Controller('plagiarism-checks')
export class PlagiarismChecksController {
  constructor(private readonly service: PlagiarismChecksService) {}

  // ---- Public "me" routes: same trust model as thesis-students' "me/*" —
  // only reachable via the Next.js BFF, which has already verified the
  // caller's identity and forwards the real email. Declared before the
  // admin `:id/*` routes below so "me"/"me/file" aren't swallowed by them.

  // Full-control @Res() (not passthrough): Nest's default reply pipeline
  // treats a returned `null`/`undefined` as "no body" and calls
  // response.end() instead of response.json(), sending an EMPTY body
  // rather than the JSON literal `null` — this route's whole contract is
  // "200 + null when the student hasn't submitted one yet", so that empty
  // body would break every caller's `res.json()`. Writing the response
  // directly avoids Nest's implicit null-handling entirely.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me')
  async getMine(@Query('email') email: string, @Res() res: Response) {
    const request = await this.service.getMine(email);
    res.json(request);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/file')
  async getMyFile(@Query('email') email: string, @Res() res: Response) {
    const request = await this.service.getOwnFileForDownload(email);
    this.streamFile(request, res);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/history')
  getHistory(@Query('email') email: string) {
    return this.service.getHistory(email);
  }

  // 'me/:id/file' before the admin ':id/file' below, same reasoning as the
  // comment above — otherwise this would never be reached.
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/:id/file')
  async getMyHistoryFile(
    @Param('id') id: string,
    @Query('email') email: string,
    @Res() res: Response,
  ) {
    const request = await this.service.getFileForStudent(email, id);
    this.streamFile(request, res);
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/:id/certificate')
  async getMyCertificate(
    @Param('id') id: string,
    @Query('email') email: string,
    @Res() res: Response,
  ) {
    const pdf = await this.service.getCertificateForStudent(email, id);
    this.sendCertificate(pdf, res);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @StudentSelfService()
  @Post('me')
  @UseInterceptors(
    FileInterceptor('bapDocument', { limits: { fileSize: MAX_BAP_BYTES } }),
  )
  submit(
    @Body() dto: CreatePlagiarismCheckDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.service.submit(dto, file);
  }

  // ---- Admin ----

  @UseGuards(JwtAuthGuard)
  @Get()
  listAll() {
    return this.service.listAll();
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/review')
  review(
    @Param('id') id: string,
    @Body() dto: ReviewPlagiarismCheckDto,
    @CurrentUser() admin: { username: string },
  ) {
    return this.service.review(id, dto, admin.username);
  }

  // Public verification exposes only the immutable certificate facts, never
  // BAP files, drive links, email addresses, or the QR capability itself.
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('verify/:code')
  verifyCertificate(@Param('code') code: string) {
    return this.service.verifyCertificate(code);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/certificate')
  async getCertificateForAdmin(@Param('id') id: string, @Res() res: Response) {
    const pdf = await this.service.getCertificateForAdmin(id);
    this.sendCertificate(pdf, res);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/file')
  async getFileForAdmin(@Param('id') id: string, @Res() res: Response) {
    const request = await this.service.getFileForAdmin(id);
    this.streamFile(request, res);
  }

  private streamFile(
    request: { id: string; bapDocumentName: string },
    res: Response,
  ) {
    const path = plagiarismCheckFilePath(request.id);
    if (!existsSync(path)) {
      throw new NotFoundException('File not found');
    }
    res.set({
      'Content-Disposition': contentDispositionHeader(
        'attachment',
        request.bapDocumentName,
      ),
    });
    createReadStream(path).pipe(res);
  }

  private sendCertificate(pdf: Buffer, res: Response) {
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': contentDispositionHeader(
        'attachment',
        'surat-keterangan-cek-turnitin.pdf',
      ),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    });
    res.send(pdf);
  }
}
