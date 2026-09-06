import {
  IsEmail,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';

export class UpdateThesisProgressDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  driveLink?: string;

  // Explicit flag so a client can clear a previously attached file without
  // sending a replacement (e.g. switching to a Drive link instead).
  @IsOptional()
  @IsString()
  removeFile?: string;
}
