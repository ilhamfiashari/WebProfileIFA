import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { LOCALES } from '../../common/i18n';

export class UpdatePreferencesDto {
  @IsOptional()
  @IsBoolean()
  notifyEmail?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyReminder?: boolean;

  @IsOptional()
  @IsBoolean()
  notifySecurityEmail?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyNewLogin?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyFailedAttempts?: boolean;

  @IsOptional()
  @IsBoolean()
  notifySecurityChanges?: boolean;

  @IsOptional()
  @IsIn(LOCALES)
  locale?: string;
}
