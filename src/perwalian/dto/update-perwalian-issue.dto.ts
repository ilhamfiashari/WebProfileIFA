import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const PERWALIAN_ISSUE_STATUSES = [
  'Baru',
  'Diproses',
  'Selesai',
] as const;

export class UpdatePerwalianIssueDto {
  @IsIn(PERWALIAN_ISSUE_STATUSES)
  status: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  adminNote?: string;
}
