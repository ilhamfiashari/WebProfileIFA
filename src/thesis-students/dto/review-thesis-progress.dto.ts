import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const THESIS_PROGRESS_STATUSES = [
  'Menunggu',
  'Disetujui',
  'Perlu Revisi',
] as const;

export class ReviewThesisProgressDto {
  @IsIn(THESIS_PROGRESS_STATUSES)
  status: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  dosenNotes?: string;
}
