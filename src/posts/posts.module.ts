import { Module } from '@nestjs/common';
import { PostsService } from './posts.service';
import { PostsController } from './posts.controller';
import { BlogNewsletterMailer } from './blog-newsletter-mailer';
import { SiteSettingsModule } from '../site-settings/site-settings.module';

@Module({
  imports: [SiteSettingsModule],
  controllers: [PostsController],
  providers: [PostsService, BlogNewsletterMailer],
})
export class PostsModule {}
