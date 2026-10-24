import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

// The About page ships with built-in copy (Indonesian and English). What an
// admin saves here is a set of overrides: only the fields that differ from the
// built-in text, per language. A field that is missing keeps the built-in text.

// Slug of a file under the site's /images/courses/*.webp folder. Restricted to
// this shape (no dots or slashes) so it can only ever name one of those files.
const TOPIC_IMAGE_PATTERN = /^[a-z0-9-]{1,60}$/;

export class AboutEducationItemDto {
  @IsString()
  @MaxLength(30)
  degree: string;

  @IsString()
  @MaxLength(160)
  institution: string;

  @IsString()
  @MaxLength(160)
  field: string;

  @IsString()
  @MaxLength(30)
  years: string;
}

export class AboutTopicDto {
  @IsString()
  @MaxLength(80)
  title: string;

  @IsString()
  @MaxLength(300)
  detail: string;

  @Matches(TOPIC_IMAGE_PATTERN, {
    message: 'image must be the name of a course image',
  })
  image: string;
}

export const MAX_ABOUT_EDUCATION_ITEMS = 10;
export const MAX_ABOUT_TOPICS = 12;

export class AboutContentDto {
  @IsOptional() @IsString() @MaxLength(300) heroLead?: string;
  @IsOptional() @IsString() @MaxLength(120) heroAccent?: string;
  @IsOptional() @IsString() @MaxLength(60) profile?: string;
  @IsOptional() @IsString() @MaxLength(80) contact?: string;

  @IsOptional() @IsString() @MaxLength(60) education?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_ABOUT_EDUCATION_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => AboutEducationItemDto)
  educationHistory?: AboutEducationItemDto[];

  @IsOptional() @IsString() @MaxLength(60) research?: string;
  @IsOptional() @IsString() @MaxLength(40) all?: string;
  @IsOptional() @IsString() @MaxLength(80) developed?: string;
  @IsOptional() @IsString() @MaxLength(40) details?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_ABOUT_TOPICS)
  @ValidateNested({ each: true })
  @Type(() => AboutTopicDto)
  topics?: AboutTopicDto[];

  @IsOptional() @IsString() @MaxLength(120) collaboration?: string;
  @IsOptional() @IsString() @MaxLength(80) writing?: string;
  @IsOptional() @IsString() @MaxLength(300) writingDetail?: string;
  @IsOptional() @IsString() @MaxLength(80) projects?: string;
  @IsOptional() @IsString() @MaxLength(300) projectsDetail?: string;
  @IsOptional() @IsString() @MaxLength(80) expertise?: string;
  @IsOptional() @IsString() @MaxLength(300) expertiseDetail?: string;
}

export class UpdateAboutPageDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => AboutContentDto)
  id?: AboutContentDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => AboutContentDto)
  en?: AboutContentDto;
}
