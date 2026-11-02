import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateNotificationsDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsBoolean()
  newLogin?: boolean;

  @IsOptional()
  @IsBoolean()
  failedAttempts?: boolean;

  @IsOptional()
  @IsBoolean()
  securityChanges?: boolean;
}
