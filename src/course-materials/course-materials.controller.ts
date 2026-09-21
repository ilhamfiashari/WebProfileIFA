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
import { Throttle } from '@nestjs/throttler';
import { FileInterceptor } from '@nestjs/platform-express';
import { existsSync, createReadStream } from 'fs';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { assertMatchingSignature } from '../common/upload-safety';
import { CourseMaterialsService } from './course-materials.service';
import { CreateCourseMaterialDto } from './dto/create-course-material.dto';
import { UpdateCourseMaterialDto } from './dto/update-course-material.dto';
import { VerifyAccessCodeDto } from './dto/verify-access-code.dto';
import { courseMaterialFilePath } from './course-material-storage';
import { StudentSelfService } from '../user-account/service-identity';

const MAX_MATERIAL_FILE_BYTES = 3 * 1024 * 1024;

@Controller('course-materials')
export class CourseMaterialsController {
  constructor(private readonly service: CourseMaterialsService) {}

  @Get('course/:courseId')
  findPublished(@Param('courseId') courseId: string) {
    return this.service.findPublished(courseId);
  }

  // Lets the Next.js download route enforce the release schedule (and, if
  // set, the access-code grant) before it streams a file, which it can't do
  // from a material id alone. Never returns the access code itself — only
  // whether one is required and whether this email has already unlocked it.
  @StudentSelfService()
  @Get(':id/release-info')
  async getReleaseInfo(
    @Param('id') id: string,
    @Query('email') email?: string,
  ) {
    const material = await this.service.findOneAny(id);
    const granted = material.accessCodeEnabled
      ? email
        ? await this.service.hasAccessGrant(id, email)
        : false
      : true;
    return {
      published: material.published,
      releaseAt: material.releaseAt,
      requiresAccessCode: material.accessCodeEnabled,
      granted,
    };
  }

  // Not guarded: this is fetched server-to-server by the public Next.js
  // download flow, which has already verified the caller's own session and
  // only ever forwards that caller's own email — the same trust model as
  // :id/file below.
  // Guessing a short code is the one thing worth throttling harder than the
  // rest of this API: 10 tries a minute per client.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @StudentSelfService()
  @Post(':id/verify-access-code')
  verifyAccessCode(@Param('id') id: string, @Body() body: VerifyAccessCodeDto) {
    if (!body.code.trim() || !body.email) {
      return { granted: false };
    }
    return this.service.verifyAccessCode(id, body.code, body.email);
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/all')
  findAll(@Query('courseId') courseId: string) {
    return this.service.findAll(courseId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('admin/:id')
  findOne(@Param('id') id: string) {
    return this.service.findOneAny(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() dto: CreateCourseMaterialDto) {
    return this.service.create(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateCourseMaterialDto) {
    return this.service.update(id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/file')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_MATERIAL_FILE_BYTES } }),
  )
  uploadFile(
    @Param('id') id: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    if (file.mimetype !== 'application/pdf') {
      throw new BadRequestException('Only PDF files are accepted');
    }
    assertMatchingSignature(file, 'File content is not a valid PDF');
    return this.service.saveFile(id, file);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/file')
  removeFile(@Param('id') id: string) {
    return this.service.removeFile(id);
  }

  // Not guarded: this is fetched server-to-server by the public Next.js
  // download route (which performs the real @if.itera.ac.id access check)
  // after it decides the request is entitled. The backend only binds to
  // 127.0.0.1 in production, so it is never reachable directly from the
  // internet — see deploy/README.md.
  @StudentSelfService()
  @Get(':id/file')
  async getFile(@Param('id') id: string, @Res() res: Response) {
    const material = await this.service.findOneAny(id);
    const path = courseMaterialFilePath(id);
    if (!existsSync(path)) {
      throw new NotFoundException('Material file not found');
    }
    const filename = `pertemuan-${material.meetingNumber}-${material.title}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename || 'materi'}.pdf"`,
    });
    createReadStream(path).pipe(res);
  }
}
