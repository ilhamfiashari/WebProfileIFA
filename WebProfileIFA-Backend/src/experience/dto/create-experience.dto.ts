import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateExperienceDto {
  @IsString()
  @MaxLength(200)
  position: string;

  @IsString()
  @MaxLength(200)
  company: string;

  @IsString()
  @MaxLength(200)
  location: string;

  @IsDateString()
  startDate: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsString()
  @MaxLength(10_000)
  description: string;

  @IsString()
  @MaxLength(10_000)
  achievements: string;

  @IsString()
  @MaxLength(2000)
  skills: string;

  @IsOptional()
  @IsString()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  companyUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(/^(?:\/(?!\/)|https:\/\/)/i, {
    message: 'logo must be a local /public path or an HTTPS URL',
  })
  @MaxLength(2048)
  logo?: string;

  @IsOptional()
  @IsInt()
  order?: number;

  @IsOptional()
  @IsBoolean()
  published?: boolean;
}
