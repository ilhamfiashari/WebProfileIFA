import {
  IsBoolean,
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

  @IsOptional()
  @IsString()
  @MaxLength(100)
  tag?: string;

  @IsOptional()
  @IsBoolean()
  published?: boolean;
}
