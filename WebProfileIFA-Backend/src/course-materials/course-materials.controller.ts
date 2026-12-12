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
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { FilesInterceptor } from '@nestjs/platform-express';
import { existsSync, createReadStream } from 'fs';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { assertMatchingSignature } from '../common/upload-safety';
import { CourseMaterialsService } from './course-materials.service';
import { CreateCourseMaterialDto } from './dto/create-course-material.dto';
import { UpdateCourseMaterialDto } from './dto/update-course-material.dto';
import { AddCourseMaterialLinkDto } from './dto/add-course-material-link.dto';
import { VerifyAccessCodeDto } from './dto/verify-access-code.dto';
import { courseMaterialFileDiskPath } from './course-material-storage';
import { StudentSelfService } from '../user-account/service-identity';

// Per file — matches the "1 pdf maksimal 1 mb" rule even though several can
// be uploaded in the same request.
const MAX_MATERIAL_FILE_BYTES = 1 * 1024 * 1024;
const MAX_FILES_PER_UPLOAD = 10;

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
  @Get(':id/files')
  listFiles(@Param('id') id: string) {
    return this.service.listFiles(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/files')
  @UseInterceptors(
    FilesInterceptor('files', MAX_FILES_PER_UPLOAD, {
      limits: { fileSize: MAX_MATERIAL_FILE_BYTES },
    }),
  )
  uploadFiles(
    @Param('id') id: string,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    if (!Array.isArray(files) || files.length === 0) {
      throw new BadRequestException('No file uploaded');
    }
    for (const file of files) {
      if (file.mimetype !== 'application/pdf') {
        throw new BadRequestException('Only PDF files are accepted');
      }
      assertMatchingSignature(file, 'File content is not a valid PDF');
    }
    return this.service.addFiles(id, files);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/links')
  addLink(@Param('id') id: string, @Body() dto: AddCourseMaterialLinkDto) {
    return this.service.addLink(id, dto.url, dto.title);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/files/:fileId')
  removeFile(@Param('id') id: string, @Param('fileId') fileId: string) {
    return this.service.removeFile(id, fileId);
  }

  // The public Next.js download route already checks the release schedule
  // and access-code grant via getReleaseInfo() before ever reaching here —
  // but this endpoint re-checks the same entitlement itself rather than
  // trusting that upstream gate alone, the same defense-in-depth stance
  // every other self-service route in this API takes toward its own caller.
  @StudentSelfService()
  @Get(':id/files/:fileId')
  async getFile(
    @Param('id') id: string,
    @Param('fileId') fileId: string,
    @Query('email') email: string | undefined,
    @Res() res: Response,
  ) {
    const material = await this.service.findOneAny(id);
    if (!(await this.service.isEntitled(material, email))) {
      // Same response whether it's unpublished, not yet released, or
      // access-code gated — which reason it was is the Next.js gate's job
      // to explain to the student, not this endpoint's.
      throw new NotFoundException('Material file not found');
    }
    const file = await this.service.getFileRecord(id, fileId);
    // Link entries have no file on disk; hand the target back so the Next.js
    // route (which has already done the access checks) can redirect to it.
    if (file.externalUrl) {
      return res.json({ externalUrl: file.externalUrl });
    }
    const path = courseMaterialFileDiskPath(file.id);
    if (!existsSync(path)) {
      throw new NotFoundException('Material file not found');
    }
    const baseName = file.originalName
      ? file.originalName.replace(/\.pdf$/i, '')
      : `pertemuan-${material.meetingNumber}-${material.title}`;
    const filename = baseName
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
