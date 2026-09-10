import { Module } from '@nestjs/common';
import { SiteSettingsModule } from '../site-settings/site-settings.module';
import { SeoController } from './seo.controller';
import { SeoService } from './seo.service';

@Module({
  imports: [SiteSettingsModule],
  controllers: [SeoController],
  providers: [SeoService],
})
export class SeoModule {}
