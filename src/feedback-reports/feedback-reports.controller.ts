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
import { existsSync, createReadStream } from 'fs';
import { extname } from 'path';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { assertMatchingSignature } from '../common/upload-safety';
import { CreateFeedbackReportDto } from './dto/create-feedback-report.dto';
import { UpdateFeedbackReportDto } from './dto/update-feedback-report.dto';
import { extensionForScreenshotMimetype } from './feedback-report-storage';
import { FeedbackReportsService } from './feedback-reports.service';
import { StudentSelfService } from '../user-account/service-identity';

const MAX_SCREENSHOT_BYTES = 500 * 1024;
const MIME_TYPE_BY_EXTENSION: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};

@Controller('feedback-reports')
export class FeedbackReportsController {
  constructor(private readonly service: FeedbackReportsService) {}

  // Public: same trust model as the other "me/*" self-service routes on
  // thesis-students — the backend only binds to 127.0.0.1, so this is only
  // ever reached by our own Next.js server, which has already verified the
  // caller's identity via its own site-user session cookie.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @StudentSelfService()
  @Post()
  @UseInterceptors(
    FileInterceptor('screenshot', {
      limits: { fileSize: MAX_SCREENSHOT_BYTES },
    }),
  )
  create(
    @Body() dto: CreateFeedbackReportDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (file && !extensionForScreenshotMimetype(file.mimetype)) {
      throw new BadRequestException(
        'Tipe file tidak didukung. Gunakan PNG, JPG, atau WEBP.',
      );
    }
    // Anyone with a site session can reach this route, so don't take the
    // client's word for the type — the bytes have to match it too.
    if (file) {
      assertMatchingSignature(
        file,
        'Isi file tidak cocok dengan tipe PNG, JPG, atau WEBP.',
      );
    }
    return this.service.create(dto, file);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me')
  getMine(@Query('email') email: string) {
    return this.service.findByEmail(email);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @StudentSelfService()
  @Get('me/:id/screenshot')
  async getMyScreenshot(
    @Param('id') id: string,
    @Query('email') email: string,
    @Res() res: Response,
  ) {
    const report = await this.service.findOneForStudent(email, id);
    const path = this.service.screenshotFilePath(report);
    if (!path || !existsSync(path)) {
      throw new NotFoundException('Screenshot not found');
    }
    res.set({
      'Content-Type':
        MIME_TYPE_BY_EXTENSION[extname(path)] ?? 'application/octet-stream',
      'Content-Disposition': `inline; filename="${report.screenshotName}"`,
    });
    createReadStream(path).pipe(res);
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  findAll() {
    return this.service.findAll();
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateFeedbackReportDto) {
    return this.service.updateStatus(id, dto.status);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/screenshot')
  async getScreenshot(@Param('id') id: string, @Res() res: Response) {
    const report = await this.service.findOneAny(id);
    const path = this.service.screenshotFilePath(report);
    if (!path || !existsSync(path)) {
      throw new NotFoundException('Screenshot not found');
    }
    res.set({
      'Content-Type':
        MIME_TYPE_BY_EXTENSION[extname(path)] ?? 'application/octet-stream',
      'Content-Disposition': `inline; filename="${report.screenshotName}"`,
    });
    createReadStream(path).pipe(res);
  }
}
