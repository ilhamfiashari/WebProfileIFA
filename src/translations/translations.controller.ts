import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SaveTranslationDto } from './dto/save-translation.dto';
import { TranslationsService } from './translations.service';

@Controller('translations')
export class TranslationsController {
  constructor(private readonly translations: TranslationsService) {}

  @UseGuards(JwtAuthGuard)
  @Get('admin/:entity/:id')
  getForAdmin(
    @Param('entity') entity: string,
    @Param('id') id: string,
    @Query('locale') locale?: string,
  ) {
    return this.translations.getForAdmin(entity, id, locale);
  }

  @UseGuards(JwtAuthGuard)
  @Put('admin/:entity/:id')
  save(
    @Param('entity') entity: string,
    @Param('id') id: string,
    @Body() dto: SaveTranslationDto,
    @Query('locale') locale?: string,
  ) {
    return this.translations.save(entity, id, dto.fields, locale);
  }

  // A cheap read every public page makes several times; the site's own server
  // shares one IP, so the per-IP limit would throttle real visitors.
  @SkipThrottle()
  @Get(':entity')
  listPublic(
    @Param('entity') entity: string,
    @Query('locale') locale?: string,
  ) {
    return this.translations.listPublic(entity, locale);
  }
}
