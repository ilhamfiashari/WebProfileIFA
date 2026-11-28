import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateBlogNewsletterDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsBoolean()
  sendWelcomeEmail?: boolean;

  @IsOptional()
  @IsBoolean()
  autoNotifyOnPublish?: boolean;

  @IsOptional()
  @IsBoolean()
  showOnBlogList?: boolean;

  @IsOptional()
  @IsBoolean()
  showOnArticlePage?: boolean;
}
