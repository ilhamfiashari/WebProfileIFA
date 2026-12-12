import {
  IsEmail,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateRevisionRequestDto {
  @IsEmail()
  email: string;

  /** New topic / notes for the entry. Leave out to keep the current text. */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  /** New Drive link for the entry. Leave out to keep the current link. */
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  driveLink?: string;

  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  reason: string;
}
