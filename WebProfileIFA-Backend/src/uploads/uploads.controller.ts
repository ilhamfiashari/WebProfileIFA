import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { existsSync, createReadStream, writeFileSync } from 'fs';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { assertMatchingSignature } from '../common/upload-safety';
import {
  contentTypeForFilename,
  ensureImageUploadDir,
  extensionForMimetype,
  imageFilePath,
  isSafeImageFilename,
  listImageUploads,
} from './image-storage';

const MAX_IMAGE_BYTES = 1024 * 1024;

@Controller('uploads')
export class UploadsController {
  @UseGuards(JwtAuthGuard)
  @Post('image')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES } }),
  )
  uploadImage(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file uploaded');

    const extension = extensionForMimetype(file.mimetype);
    if (!extension) {
      throw new BadRequestException('Only PNG and JPG images are accepted');
    }
    assertMatchingSignature(file, 'File content is not a valid PNG or JPG');

    ensureImageUploadDir();
    const filename = `${randomUUID()}${extension}`;
    writeFileSync(imageFilePath(filename), file.buffer);

    return { url: `/uploads/image/${filename}` };
  }

  // Admin-only media library listing, backing the "Pilih dari Media" picker.
  @UseGuards(JwtAuthGuard)
  @Get('images')
  listImages() {
    return listImageUploads();
  }

  // Not guarded: uploaded images are public site content (course covers,
  // certification badges, etc.), fetched server-to-server by the public
  // Next.js image route. The backend only binds to 127.0.0.1 in production
  // — see deploy/README.md.
  @Get('image/:filename')
  getImage(@Param('filename') filename: string, @Res() res: Response) {
    if (!isSafeImageFilename(filename)) {
      throw new NotFoundException('Image not found');
    }
    const path = imageFilePath(filename);
    if (!existsSync(path)) {
      throw new NotFoundException('Image not found');
    }
    res.set({
      'Content-Type':
        contentTypeForFilename(filename) || 'application/octet-stream',
      // Filenames are random UUIDs and never reused, so a cached response
      // for one is valid forever.
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
    createReadStream(path).pipe(res);
  }
}
