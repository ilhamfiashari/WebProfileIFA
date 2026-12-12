import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateCookieConsentDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  privacyUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  impressumUrl?: string;
}
