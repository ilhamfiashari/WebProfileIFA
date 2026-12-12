import { IsBoolean } from 'class-validator';

export class CreateBackupDto {
  @IsBoolean()
  includeDatabase: boolean;

  @IsBoolean()
  includeFiles: boolean;
}
