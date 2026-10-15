import { IsBoolean } from 'class-validator';

export class RestoreBackupDto {
  @IsBoolean()
  database: boolean;

  @IsBoolean()
  files: boolean;
}
