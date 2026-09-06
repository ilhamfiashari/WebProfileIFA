import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateMenuVisibilityDto } from './dto/update-menu-visibility.dto';
import { SiteSettingsService } from './site-settings.service';

@Controller('site-settings')
export class SiteSettingsController {
  constructor(private readonly service: SiteSettingsService) {}

  // Public: the marketing nav and each guarded page both read this,
  // unauthenticated, to decide what a visitor is allowed to see.
  @Get('menu-visibility')
  getMenuVisibility() {
    return this.service.getMenuVisibility();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('menu-visibility')
  updateMenuVisibility(@Body() dto: UpdateMenuVisibilityDto) {
    return this.service.setMenuVisibility(dto.key, dto.visible);
  }
}
