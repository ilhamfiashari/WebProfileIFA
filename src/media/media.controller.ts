import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MediaQueryDto } from './dto/media-query.dto';
import { UpdateMediaDto } from './dto/update-media.dto';
import { MediaService } from './media.service';

@UseGuards(JwtAuthGuard)
@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Get()
  list(@Query() query: MediaQueryDto) {
    return this.media.list(query);
  }

  @Patch('images/:filename')
  updateImage(
    @Param('filename') filename: string,
    @Body() dto: UpdateMediaDto,
  ) {
    return this.media.updateImage(filename, dto);
  }

  @Delete('images/:filename')
  deleteImage(@Param('filename') filename: string) {
    return this.media.deleteImage(filename);
  }
}
