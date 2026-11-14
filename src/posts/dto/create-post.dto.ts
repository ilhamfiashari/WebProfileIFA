import 'reflect-metadata';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class PostReferenceDto {
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  authors?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}$/, { message: 'year must be four digits' })
  year?: string;

  @IsOptional()
  @IsString()
  @Matches(/^https?:\/\//i, {
    message: 'url must start with http:// or https://',
  })
  @MaxLength(2048)
  url?: string;
}

export class CreatePostDto {
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(160)
  slug: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @IsString()
  @MaxLength(2000)
  summary: string;

  @IsString()
  @MaxLength(100_000)
  content: string;

  @IsOptional()
  @IsString()
  @Matches(/^(?:\/(?!\/)|https:\/\/)/i, {
    message: 'image must be a local /public path or an HTTPS URL',
  })
  @MaxLength(2048)
  image?: string;

  // Free-form tag names, created on the fly if they don't exist yet.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  tagNames?: string[];

  // Ids of existing Category rows — picked from a fixed list, not free text.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  categoryIds?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(60)
  seoTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  metaDescription?: string;

  @IsOptional()
  @IsBoolean()
  published?: boolean;

  @IsOptional()
  @IsBoolean()
  commentsEnabled?: boolean;

  // null explicitly clears a previously-set schedule (e.g. switching a post
  // back to Draft); omitting the field entirely leaves it untouched.
  @IsOptional()
  @IsDateString()
  scheduledAt?: string | null;

  // Sources cited at the end of the article.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PostReferenceDto)
  references?: PostReferenceDto[];

  // Slugs of articles to suggest at the end of this one.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(160, { each: true })
  relatedSlugs?: string[];

  // Set by the editor on an explicit save or publish: the version is then kept
  // as its own entry in the history instead of being folded into the autosave.
  @IsOptional()
  @IsString()
  @MaxLength(80)
  versionLabel?: string;
}
