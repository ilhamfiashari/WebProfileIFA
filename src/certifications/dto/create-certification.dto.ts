import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateCertificationDto {
  @IsString()
  @MaxLength(200)
  name: string;

  @IsString()
  @MaxLength(200)
  issuer: string;

  @IsString()
  @MaxLength(50)
  issueDate: string;

  @IsOptional()
  @IsString()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  credentialUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(/^(?:\/(?!\/)|https:\/\/)/i, {
    message: 'image must be a local /public path or an HTTPS URL',
  })
  @MaxLength(2048)
  image?: string;

  @IsOptional()
  @IsInt()
  order?: number;

  @IsOptional()
  @IsBoolean()
  published?: boolean;
}
