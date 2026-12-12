import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export const SOCIAL_PLATFORMS = [
  'github',
  'threads',
  'linkedin',
  'instagram',
  'email',
  'x',
  'youtube',
  'scholar',
  'sinta',
  'orcid',
  'tiktok',
  'website',
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export class SocialLinkItemDto {
  @IsIn(SOCIAL_PLATFORMS)
  platform: SocialPlatform;

  @IsString()
  @MaxLength(60)
  label: string;

  @IsString()
  @MaxLength(120)
  username: string;

  @IsString()
  @MaxLength(500)
  url: string;

  @IsBoolean()
  enabled: boolean;
}

export class UpdateSocialLinksDto {
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => SocialLinkItemDto)
  links: SocialLinkItemDto[];
}
