import { Module } from '@nestjs/common';
import { SiteSettingsModule } from '../site-settings/site-settings.module';
import { CommentsService } from './comments.service';
import { CommentsController } from './comments.controller';

@Module({
  imports: [SiteSettingsModule],
  controllers: [CommentsController],
  providers: [CommentsService],
})
export class CommentsModule {}
