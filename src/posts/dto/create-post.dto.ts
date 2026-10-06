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
} from 'class-validator';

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
}
