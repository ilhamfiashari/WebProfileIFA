import { IsBoolean, IsIn, IsInt, Max, Min } from 'class-validator';

export const BACKUP_FREQUENCIES = ['daily', 'weekly', 'monthly'] as const;
export type BackupFrequency = (typeof BACKUP_FREQUENCIES)[number];

export class UpdateBackupSettingsDto {
  @IsBoolean()
  autoBackupEnabled: boolean;

  @IsIn(BACKUP_FREQUENCIES)
  frequency: BackupFrequency;

  @IsInt()
  @Min(1)
  @Max(365)
  retentionDays: number;
}
