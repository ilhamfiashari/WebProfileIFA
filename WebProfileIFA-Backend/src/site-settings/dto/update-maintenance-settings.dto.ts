import {
  IsBoolean,
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateMaintenanceSettingsDto {
  @IsBoolean()
  enabled: boolean;

  @IsString()
  @MaxLength(1000)
  message: string;

  @IsOptional()
  @IsISO8601()
  endAt?: string | null;

  @IsBoolean()
  adminBypass: boolean;
}
